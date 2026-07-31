const express = require('express');
const cors = require('cors');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { Pool } = require('pg');
const nodemailer = require('nodemailer');
const crypto = require('crypto');
const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const session = require('express-session');
const rateLimit = require('express-rate-limit');
const axios = require('axios');

const app = express();
const PORT = process.env.PORT || 3000;

// Refuse to boot in production with placeholder secrets -- these sign every JWT and
// session cookie the app issues, so a fallback here would let anyone forge tokens.
if (process.env.NODE_ENV === 'production') {
    const missing = ['JWT_SECRET', 'SESSION_SECRET'].filter(key => !process.env[key]);
    if (missing.length > 0) {
        console.error(`FATAL: ${missing.join(', ')} must be set in production. Refusing to start.`);
        process.exit(1);
    }
}

// Database connection
const pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.DB_SSL_ENABLED === 'true' 
        ? { rejectUnauthorized: false } 
        : false
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// Serve PWA files from the 'public' directory
app.use(express.static(path.join(__dirname, 'public')));
// Serve other static files from the root directory
app.use(express.static('.'));

// Rate limiters for auth abuse surfaces
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: { success: false, message: 'Too many login attempts. Please try again in 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false
});

const passwordResetLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 3,
    message: { success: false, message: 'Too many requests. Please try again in an hour.' },
    standardHeaders: true,
    legacyHeaders: false
});

const resendVerificationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 3,
    message: { success: false, message: 'Too many requests. Please try again in an hour.' },
    standardHeaders: true,
    legacyHeaders: false
});

// Session configuration for Google OAuth
app.use(session({
    secret: process.env.SESSION_SECRET || 'your-secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        secure: process.env.NODE_ENV === 'production',
        maxAge: 24 * 60 * 60 * 1000 // 24 hours
    }
}));

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());

// Create uploads directory if it doesn't exist
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// Configure multer for file uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, file.fieldname + '-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const upload = multer({ 
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
    fileFilter: (req, file, cb) => {
        const allowedTypes = /jpeg|jpg|png|gif/;
        const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());
        const mimetype = allowedTypes.test(file.mimetype);
        
        if (mimetype && extname) {
            return cb(null, true);
        } else {
            cb(new Error('Only image files are allowed'));
        }
    }
});

// JWT secret
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key';

// Google OAuth configuration
passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID || 'your-google-client-id',
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || 'your-google-client-secret',
    callbackURL: "/api/auth/google/callback"
}, async (accessToken, refreshToken, profile, done) => {
    try {
        const email = profile.emails[0].value;
        const fullName = profile.displayName;
        const googleId = profile.id;
        
        // Check if user exists by email
        const existingUser = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        
        if (existingUser.rows.length > 0) {
            // User exists, update Google ID if not set
            const user = existingUser.rows[0];
            if (!user.google_id) {
                await pool.query('UPDATE users SET google_id = $1 WHERE id = $2', [googleId, user.id]);
                user.google_id = googleId;
            }
            return done(null, user);
        } else {
            // Create new user with Google authentication
            const hashedPassword = await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 10);
            const result = await pool.query(`
                INSERT INTO users (phone, email, full_name, password, google_id, email_verified, status) 
                VALUES ($1, $2, $3, $4, $5, true, 'pending') 
                RETURNING *
            `, [`google_${googleId}`, email, fullName, hashedPassword, googleId]);
            
            const newUser = result.rows[0];
            
            // Notify admins of new Google registration
            await notifyAdminsOfRegistration(newUser, 'Google OAuth');
            
            return done(null, newUser);
        }
    } catch (error) {
        console.error('Google OAuth error:', error);
        return done(error, null);
    }
}));

// Passport serialization
passport.serializeUser((user, done) => {
    done(null, user.id);
});

passport.deserializeUser(async (id, done) => {
    try {
        const result = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
        done(null, result.rows[0]);
    } catch (error) {
        done(error, null);
    }
});

// Email configuration
const createEmailTransporter = async () => {
    if (process.env.NODE_ENV === 'production') {
        // In production, use real credentials
        return nodemailer.createTransport({
            host: process.env.EMAIL_HOST,
            port: process.env.EMAIL_PORT,
            secure: true,
            auth: {
                user: process.env.EMAIL_USER,
                pass: process.env.EMAIL_PASS
            }
        });
    } else {
        // In development, use Ethereal to create a test account
        const testAccount = await nodemailer.createTestAccount();
        console.log(' ethereal user: %s', testAccount.user);
        console.log(' ethereal password: %s', testAccount.pass);
        return nodemailer.createTransport({
            host: 'smtp.ethereal.email',
            port: 587,
            secure: false, // true for 465, false for other ports
            auth: {
                user: testAccount.user, // generated ethereal user
                pass: testAccount.pass, // generated ethereal password
            },
        });
    }
};

// Generate verification token
const generateVerificationToken = () => {
    return crypto.randomBytes(32).toString('hex');
};

// Reset tokens are stored as bcrypt hashes (a DB dump alone can't be used to reset
// anyone's password), so a lookup means scanning the small set of currently-active
// reset requests and comparing each -- there's no way to index a bcrypt hash by input.
const findUserByResetToken = async (plaintextToken) => {
    const candidates = await pool.query(
        'SELECT id, reset_token FROM users WHERE reset_token IS NOT NULL AND reset_token_expires > NOW()'
    );

    for (const candidate of candidates.rows) {
        if (await bcrypt.compare(plaintextToken, candidate.reset_token)) {
            return candidate.id;
        }
    }

    return null;
};

// Admin notification system
const notifyAdminsOfRegistration = async (user, registrationType = 'Email') => {
    try {
        // Get all admin users
        const admins = await pool.query("SELECT email FROM users WHERE role IN ('admin', 'super_admin') AND email IS NOT NULL");
        
        console.log('\n=== ADMIN NOTIFICATION ===');
        console.log(`New ${registrationType} Registration:`);
        console.log(`Name: ${user.full_name}`);
        console.log(`Email: ${user.email}`);
        console.log(`Phone: ${user.phone}`);
        console.log(`Registration Type: ${registrationType}`);
        console.log(`Status: ${user.status}`);
        console.log(`Admin Review Required: YES`);
        console.log('========================\n');

        if (admins.rows.length === 0) {
            return true;
        }

        const transporter = await createEmailTransporter();
        const mailOptions = {
            from: '"TicketNavigator" <no-reply@ticketnavigator.com>',
            to: admins.rows.map(admin => admin.email).join(','),
            subject: `New Registration Pending Approval: ${user.full_name}`,
            html: `
                <p>A new user has registered and is awaiting approval.</p>
                <ul>
                    <li><strong>Name:</strong> ${user.full_name}</li>
                    <li><strong>Email:</strong> ${user.email}</li>
                    <li><strong>Phone:</strong> ${user.phone}</li>
                    <li><strong>Registration Type:</strong> ${registrationType}</li>
                </ul>
                <p>Log in to the Admin Panel to review this registration.</p>
            `,
        };

        const info = await transporter.sendMail(mailOptions);

        if (process.env.NODE_ENV !== 'production') {
            console.log('Admin notification sent: %s', info.messageId);
            console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
        }

        return true;
    } catch (error) {
        console.error('Admin notification error:', error);
        return false;
    }
};

// Send verification email
const sendVerificationEmail = async (email, token, fullName) => {
    const verificationUrl = `${process.env.BASE_URL || 'http://localhost:3000'}/api/auth/verify-email?token=${token}`;
    
    try {
        const transporter = await createEmailTransporter();

        const mailOptions = {
            from: '"TicketNavigator" <no-reply@ticketnavigator.com>',
            to: email,
            subject: 'Verify Your Email Address',
            html: `
                <p>Hello ${fullName},</p>
                <p>Thank you for registering. Please click the link below to verify your email address:</p>
                <a href="${verificationUrl}">${verificationUrl}</a>
                <p>This link will expire in 1 hour.</p>
            `,
        };

        const info = await transporter.sendMail(mailOptions);

        if (process.env.NODE_ENV !== 'production') {
            console.log('Message sent: %s', info.messageId);
            // Log the URL to preview the email in the Ethereal web interface
            console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
        }

        return true;
    } catch (error) {
        console.error('Email sending error:', error);
        return false;
    }
};

// Send password reset email
const sendPasswordResetEmail = async (email, token, fullName) => {
    const resetUrl = `${process.env.BASE_URL || 'http://localhost:3000'}/api/auth/reset-password?token=${token}`;

    try {
        const transporter = await createEmailTransporter();

        const mailOptions = {
            from: '"TicketNavigator" <no-reply@ticketnavigator.com>',
            to: email,
            subject: 'Reset Your Password',
            html: `
                <p>Hello ${fullName},</p>
                <p>We received a request to reset your password. Click the link below to choose a new one:</p>
                <a href="${resetUrl}">${resetUrl}</a>
                <p>This link will expire in 1 hour. If you didn't request this, you can ignore this email.</p>
            `,
        };

        const info = await transporter.sendMail(mailOptions);

        if (process.env.NODE_ENV !== 'production') {
            console.log('Message sent: %s', info.messageId);
            console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
        }

        return true;
    } catch (error) {
        console.error('Email sending error:', error);
        return false;
    }
};

// Simple HTML page for token-confirmation flows (mirrors the verify-email success page)
const renderMessagePage = (title, message, showLoginLink = false) => `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>${title} - Bateau Mobile</title>
        <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
            .container { max-width: 500px; margin: 0 auto; background: white; padding: 40px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
            h1 { color: #2c5aa0; margin-bottom: 20px; }
            p { color: #666; line-height: 1.6; }
            .btn { background: #2c5aa0; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 20px; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>${title}</h1>
            <p>${message}</p>
            ${showLoginLink ? '<a href="/" class="btn">Go to Bateau Mobile</a>' : ''}
        </div>
    </body>
    </html>
`;

// HTML form for setting a new password from a reset link
const renderResetPasswordForm = (token, errorMessage = '') => `
    <!DOCTYPE html>
    <html lang="en">
    <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <title>Reset Password - Bateau Mobile</title>
        <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
            .container { max-width: 400px; margin: 0 auto; background: white; padding: 40px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); text-align: left; }
            h1 { color: #2c5aa0; margin-bottom: 20px; text-align: center; }
            label { display: block; margin-bottom: 6px; color: #333; font-size: 14px; }
            input { width: 100%; padding: 10px; margin-bottom: 16px; border: 1px solid #ccc; border-radius: 5px; box-sizing: border-box; }
            button { width: 100%; background: #2c5aa0; color: white; padding: 12px; border: none; border-radius: 5px; font-size: 16px; cursor: pointer; }
            .error { color: #c0392b; margin-bottom: 16px; }
        </style>
    </head>
    <body>
        <div class="container">
            <h1>Reset Password</h1>
            ${errorMessage ? `<p class="error">${errorMessage}</p>` : ''}
            <form method="POST" action="/api/auth/reset-password">
                <input type="hidden" name="token" value="${token}">
                <label for="password">New password</label>
                <input type="password" id="password" name="password" minlength="6" required>
                <label for="confirmPassword">Confirm new password</label>
                <input type="password" id="confirmPassword" name="confirmPassword" minlength="6" required>
                <button type="submit">Reset Password</button>
            </form>
        </div>
    </body>
    </html>
`;

// Auth middleware
/**
 * Middleware to authenticate the JWT token.
 * @param {object} req - The request object.
 * @param {object} res - The response object.
 * @param {function} next - The next middleware function.
 */
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) {
        return res.status(401).json({ success: false, message: 'Access token required' });
    }

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) {
            return res.status(403).json({ success: false, message: 'Invalid token' });
        }
        req.user = user;
        next();
    });
};

/**
 * Middleware to authorize admin and super_admin roles.
 * @param {object} req - The request object.
 * @param {object} res - The response object.
 * @param {function} next - The next middleware function.
 */
const authorizeAdmin = (req, res, next) => {
    if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
        return res.status(403).json({ success: false, message: 'Admin access required' });
    }
    next();
};

// Initialize database tables
/**
 * Initializes the database by creating tables if they don't exist and seeding default data.
 */
const initializeDatabase = async () => {
    try {
        // Users table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                phone VARCHAR(20) UNIQUE NOT NULL,
                email VARCHAR(255) UNIQUE NOT NULL,
                full_name VARCHAR(255) NOT NULL,
                id_photo VARCHAR(255),
                password VARCHAR(255) NOT NULL,
                role VARCHAR(20) DEFAULT 'user',
                status VARCHAR(20) DEFAULT 'pending',
                email_verified BOOLEAN DEFAULT false,
                verification_token VARCHAR(255),
                verification_token_expires TIMESTAMP,
                reset_token VARCHAR(255),
                reset_token_expires TIMESTAMP,
                google_id VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Migrate existing installs that predate the reset-token/google_id columns
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token VARCHAR(255)`);
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_token_expires TIMESTAMP`);
        await pool.query(`ALTER TABLE users ADD COLUMN IF NOT EXISTS google_id VARCHAR(255)`);

        // Companies table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS companies (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                logo VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Ships table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS ships (
                id SERIAL PRIMARY KEY,
                company_id INTEGER REFERENCES companies(id),
                name VARCHAR(255) NOT NULL,
                capacity INTEGER DEFAULT 100,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Routes table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS routes (
                id SERIAL PRIMARY KEY,
                from_location VARCHAR(100) NOT NULL,
                to_location VARCHAR(100) NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Schedules table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS schedules (
                id SERIAL PRIMARY KEY,
                ship_id INTEGER REFERENCES ships(id),
                route_id INTEGER REFERENCES routes(id),
                departure_time TIME NOT NULL,
                departure_date DATE NOT NULL,
                arrival_time TIME,
                price_normal DECIMAL(10,2) DEFAULT 0,
                price_middle DECIMAL(10,2) DEFAULT 0,
                price_vip DECIMAL(10,2) DEFAULT 0,
                available_seats INTEGER,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Migrate existing installs: add available_seats and backfill from ship capacity
        await pool.query(`ALTER TABLE schedules ADD COLUMN IF NOT EXISTS available_seats INTEGER`);
        await pool.query(`
            UPDATE schedules s SET available_seats = sh.capacity
            FROM ships sh
            WHERE s.ship_id = sh.id AND s.available_seats IS NULL
        `);

        // Bookings table
        await pool.query(`
            CREATE TABLE IF NOT EXISTS bookings (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id),
                schedule_id INTEGER REFERENCES schedules(id),
                ticket_class VARCHAR(20) NOT NULL,
                price DECIMAL(10,2) NOT NULL,
                payment_method VARCHAR(50),
                payment_status VARCHAR(20) DEFAULT 'pending',
                payment_reference VARCHAR(255),
                booking_status VARCHAR(20) DEFAULT 'booked',
                qr_code VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Migrate existing installs that predate the payment_reference column
        await pool.query(`ALTER TABLE bookings ADD COLUMN IF NOT EXISTS payment_reference VARCHAR(255)`);

        // Insert default companies
        const companiesCheck = await pool.query('SELECT COUNT(*) FROM companies');
        if (parseInt(companiesCheck.rows[0].count) === 0) {
            await pool.query(`
                INSERT INTO companies (name) VALUES 
                ('Emmanuel'), 
                ('Akonkwa'), 
                ('Etoile du Kivu'), 
                ('Salama'), 
                ('Ihusi'), 
                ('Englebert')
            `);
        }

        // Insert default routes
        const routesCheck = await pool.query('SELECT COUNT(*) FROM routes');
        if (parseInt(routesCheck.rows[0].count) === 0) {
            await pool.query(`
                INSERT INTO routes (from_location, to_location) VALUES 
                ('Goma', 'Bukavu'), 
                ('Bukavu', 'Goma')
            `);
        }

        // Insert default ships for each company
        const shipsCheck = await pool.query('SELECT COUNT(*) FROM ships');
        if (parseInt(shipsCheck.rows[0].count) === 0) {
            const companies = await pool.query('SELECT id, name FROM companies ORDER BY id');
            for (const company of companies.rows) {
                await pool.query(`
                    INSERT INTO ships (company_id, name, capacity) VALUES 
                    ($1, $2, 150)
                `, [company.id, `${company.name} Express`]);
            }
        }

        // Insert default schedules
        const schedulesCheck = await pool.query('SELECT COUNT(*) FROM schedules');
        if (parseInt(schedulesCheck.rows[0].count) === 0) {
            const ships = await pool.query('SELECT id FROM ships LIMIT 3');
            const routes = await pool.query('SELECT id FROM routes');
            
            if (ships.rows.length > 0 && routes.rows.length > 0) {
                const tomorrow = new Date();
                tomorrow.setDate(tomorrow.getDate() + 1);
                const tomorrowStr = tomorrow.toISOString().split('T')[0];
                
                const dayAfter = new Date();
                dayAfter.setDate(dayAfter.getDate() + 2);
                const dayAfterStr = dayAfter.toISOString().split('T')[0];

                // Morning schedules
                await pool.query(`
                    INSERT INTO schedules (ship_id, route_id, departure_time, departure_date, arrival_time, price_normal, price_middle, price_vip, available_seats) VALUES
                    ($1, $2, '06:00', $3, '10:00', 25, 40, 60, 150),
                    ($4, $5, '08:00', $6, '12:00', 25, 40, 60, 150),
                    ($7, $8, '10:00', $9, '14:00', 25, 40, 60, 150)
                `, [
                    ships.rows[0].id, routes.rows[0].id, tomorrowStr,
                    ships.rows[1] ? ships.rows[1].id : ships.rows[0].id, routes.rows[1] ? routes.rows[1].id : routes.rows[0].id, tomorrowStr,
                    ships.rows[2] ? ships.rows[2].id : ships.rows[0].id, routes.rows[0].id, dayAfterStr
                ]);
            }
        }

        // Create default super admin. Never seed a hardcoded/known password -- use
        // SUPER_ADMIN_PASSWORD if set, otherwise generate one and print it once (this
        // is the only time it's ever shown; change it via Settings after logging in).
        const adminCheck = await pool.query("SELECT COUNT(*) FROM users WHERE role = 'super_admin'");
        if (parseInt(adminCheck.rows[0].count) === 0) {
            const generatedPassword = crypto.randomBytes(9).toString('base64').replace(/[^a-zA-Z0-9]/g, '').slice(0, 12);
            const superAdminPassword = process.env.SUPER_ADMIN_PASSWORD || generatedPassword;
            const hashedPassword = await bcrypt.hash(superAdminPassword, 10);

            await pool.query(`
                INSERT INTO users (phone, email, full_name, password, role, status, email_verified)
                VALUES ('0000000000', 'admin@bateaumobile.com', 'Super Admin', $1, 'super_admin', 'approved', true)
            `, [hashedPassword]);

            if (!process.env.SUPER_ADMIN_PASSWORD) {
                console.log('\n=== SUPER ADMIN CREATED ===');
                console.log('Phone: 0000000000');
                console.log(`Password: ${superAdminPassword}`);
                console.log('This is shown only once -- save it now and change it via Settings after logging in.');
                console.log('===========================\n');
            }
        }

        console.log('Database initialized successfully');
    } catch (error) {
        console.error('Database initialization error:', error);
    }
};

// Auth routes
/**
 * Route to handle user registration.
 * @param {object} req - The request object.
 * @param {object} res - The response object.
 */
app.post('/api/auth/register', upload.single('idPhoto'), async (req, res) => {
    try {
        const { phone, email, fullName, password } = req.body;
        const idPhoto = req.file ? req.file.filename : null;

        // Validate required fields
        if (!phone || !email || !fullName || !password) {
            return res.status(400).json({ success: false, message: 'All fields are required' });
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ success: false, message: 'Invalid email format' });
        }

        // Check if user already exists
        const existingUser = await pool.query(
            'SELECT * FROM users WHERE phone = $1 OR email = $2', 
            [phone, email]
        );
        if (existingUser.rows.length > 0) {
            const existingField = existingUser.rows[0].phone === phone ? 'phone number' : 'email address';
            return res.status(400).json({ success: false, message: `This ${existingField} is already registered` });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Generate verification token
        const verificationToken = generateVerificationToken();
        const tokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

        // Insert user
        const result = await pool.query(`
            INSERT INTO users (phone, email, full_name, password, id_photo, verification_token, verification_token_expires) 
            VALUES ($1, $2, $3, $4, $5, $6, $7) 
            RETURNING id, phone, email, full_name, role, status, email_verified
        `, [phone, email, fullName, hashedPassword, idPhoto, verificationToken, tokenExpires]);

        // Send verification email
        const emailSent = await sendVerificationEmail(email, verificationToken, fullName);
        
        if (!emailSent) {
            // If email fails, we still create the user but notify about email issue
            console.warn(`Failed to send verification email to ${email}`);
        }

        res.json({ 
            success: true, 
            message: emailSent 
                ? 'Registration successful! Please check your email to verify your account.' 
                : 'Registration successful! Email verification is pending.',
            user: result.rows[0],
            emailSent
        });
    } catch (error) {
        console.error('Registration error:', error);
        res.status(500).json({ success: false, message: 'Registration failed' });
    }
});

/**
 * Route to handle user login.
 * @param {object} req - The request object.
 * @param {object} res - The response object.
 */
app.post('/api/auth/login', loginLimiter, async (req, res) => {
    try {
        const { phone, password } = req.body;

        // Find user
        const result = await pool.query('SELECT * FROM users WHERE phone = $1', [phone]);
        if (result.rows.length === 0) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        const user = result.rows[0];

        // Check password
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(401).json({ success: false, message: 'Invalid credentials' });
        }

        // Check if email is verified
        if (!user.email_verified && user.role === 'user') {
            return res.status(403).json({ success: false, message: 'Please verify your email address before logging in' });
        }

        // Check if user is approved
        if (user.status !== 'approved' && user.role === 'user') {
            return res.status(403).json({ success: false, message: 'Account pending admin approval' });
        }

        // Generate token
        const token = jwt.sign(
            { id: user.id, phone: user.phone, role: user.role },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                phone: user.phone,
                fullName: user.full_name,
                role: user.role,
                status: user.status
            }
        });
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ success: false, message: 'Login failed' });
    }
});

// Google OAuth: kick off the redirect handshake
app.get('/api/auth/google', passport.authenticate('google', { scope: ['profile', 'email'] }));

// Google OAuth: handle the redirect back from Google
app.get('/api/auth/google/callback',
    passport.authenticate('google', { session: false, failureRedirect: '/?oauthError=oauth_failed' }),
    (req, res) => {
        const user = req.user;

        // Mirror the same approval gate regular login enforces
        if (user.role === 'user' && user.status !== 'approved') {
            return res.redirect('/?oauthError=pending_approval');
        }

        const token = jwt.sign(
            { id: user.id, phone: user.phone, role: user.role },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.redirect(`/?token=${token}`);
    }
);

/**
 * Route to verify the user's token and get user data.
 * @param {object} req - The request object.
 * @param {object} res - The response object.
 */
app.get('/api/auth/verify', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query(
            'SELECT id, phone, full_name, role, status FROM users WHERE id = $1',
            [req.user.id]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, user: result.rows[0] });
    } catch (error) {
        console.error('Verification error:', error);
        res.status(500).json({ success: false, message: 'Verification failed' });
    }
});

// Email verification endpoint
app.get('/api/auth/verify-email', async (req, res) => {
    try {
        const { token } = req.query;

        if (!token) {
            return res.status(400).json({ success: false, message: 'Verification token is required' });
        }

        // Find user with this verification token
        const result = await pool.query(`
            SELECT id, email, phone, full_name, verification_token_expires, email_verified
            FROM users 
            WHERE verification_token = $1
        `, [token]);

        if (result.rows.length === 0) {
            return res.status(400).json({ success: false, message: 'Invalid verification token' });
        }

        const user = result.rows[0];

        // Check if already verified
        if (user.email_verified) {
            return res.status(200).json({ success: true, message: 'Email already verified' });
        }

        // Check if token has expired
        if (new Date() > new Date(user.verification_token_expires)) {
            return res.status(400).json({ success: false, message: 'Verification token has expired' });
        }

        // Mark the email verified. Approval is a separate, manual admin action --
        // verifying an email proves the address is real, it isn't permission to use the platform.
        await pool.query(`
            UPDATE users
            SET email_verified = true, verification_token = NULL, verification_token_expires = NULL
            WHERE id = $1
        `, [user.id]);

        await notifyAdminsOfRegistration(user, 'Email');

        // Return success page
        res.send(`
            <!DOCTYPE html>
            <html lang="en">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Email Verified - Bateau Mobile</title>
                <style>
                    body { font-family: Arial, sans-serif; text-align: center; padding: 50px; background: #f5f5f5; }
                    .container { max-width: 500px; margin: 0 auto; background: white; padding: 40px; border-radius: 10px; box-shadow: 0 2px 10px rgba(0,0,0,0.1); }
                    .success { color: #2c5aa0; font-size: 48px; margin-bottom: 20px; }
                    h1 { color: #2c5aa0; margin-bottom: 20px; }
                    p { color: #666; line-height: 1.6; }
                    .btn { background: #2c5aa0; color: white; padding: 12px 30px; text-decoration: none; border-radius: 5px; display: inline-block; margin-top: 20px; }
                </style>
            </head>
            <body>
                <div class="container">
                    <div class="success">✓</div>
                    <h1>Email Verified Successfully!</h1>
                    <p>Welcome to Bateau Mobile, ${user.full_name}!</p>
                    <p>Your email address has been verified. Your account is now pending admin approval -- you'll be able to log in once it's reviewed.</p>
                    <a href="/" class="btn">Go to Bateau Mobile</a>
                </div>
            </body>
            </html>
        `);

    } catch (error) {
        console.error('Email verification error:', error);
        res.status(500).json({ success: false, message: 'Email verification failed' });
    }
});

// Resend verification email endpoint
app.post('/api/auth/resend-verification', resendVerificationLimiter, async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required' });
        }

        // Find user by email
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const user = result.rows[0];

        // Check if already verified
        if (user.email_verified) {
            return res.status(400).json({ success: false, message: 'Email is already verified' });
        }

        // Generate new verification token
        const verificationToken = generateVerificationToken();
        const tokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

        // Update user with new token
        await pool.query(`
            UPDATE users 
            SET verification_token = $1, verification_token_expires = $2 
            WHERE id = $3
        `, [verificationToken, tokenExpires, user.id]);

        // Send verification email
        const emailSent = await sendVerificationEmail(email, verificationToken, user.full_name);

        if (emailSent) {
            res.json({ success: true, message: 'Verification email sent successfully' });
        } else {
            res.status(500).json({ success: false, message: 'Failed to send verification email' });
        }

    } catch (error) {
        console.error('Resend verification error:', error);
        res.status(500).json({ success: false, message: 'Failed to resend verification email' });
    }
});

// Request a password reset link
app.post('/api/auth/forgot-password', passwordResetLimiter, async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ success: false, message: 'Email is required' });
        }

        const genericMessage = 'If an account exists with this email, you will receive a password reset link.';

        const result = await pool.query('SELECT id, email, full_name FROM users WHERE email = $1', [email]);
        if (result.rows.length === 0) {
            // Don't reveal whether the email is registered
            return res.json({ success: true, message: genericMessage });
        }

        const user = result.rows[0];
        const resetToken = generateVerificationToken();
        const hashedToken = await bcrypt.hash(resetToken, 10);
        const tokenExpires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

        await pool.query(
            'UPDATE users SET reset_token = $1, reset_token_expires = $2 WHERE id = $3',
            [hashedToken, tokenExpires, user.id]
        );

        // Send the plaintext token exactly once, in the email link -- it's never stored
        await sendPasswordResetEmail(user.email, resetToken, user.full_name);

        res.json({ success: true, message: genericMessage });
    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({ success: false, message: 'Failed to process request' });
    }
});

// Reset password - renders the "set a new password" form from the emailed link
app.get('/api/auth/reset-password', async (req, res) => {
    try {
        const { token } = req.query;

        if (!token) {
            return res.status(400).send(renderMessagePage('Invalid Link', 'This password reset link is invalid.'));
        }

        const userId = await findUserByResetToken(token);
        if (!userId) {
            return res.status(400).send(renderMessagePage('Link Expired', 'This password reset link is invalid or has expired. Please request a new one.'));
        }

        res.send(renderResetPasswordForm(token));
    } catch (error) {
        console.error('Reset password page error:', error);
        res.status(500).send(renderMessagePage('Error', 'Something went wrong. Please try again later.'));
    }
});

// Reset password - handles the form submission
app.post('/api/auth/reset-password', passwordResetLimiter, async (req, res) => {
    try {
        const { token, password, confirmPassword } = req.body;

        if (!token || !password || !confirmPassword) {
            return res.status(400).send(renderMessagePage('Error', 'All fields are required.'));
        }

        if (password !== confirmPassword) {
            return res.status(400).send(renderResetPasswordForm(token, 'Passwords do not match.'));
        }

        if (password.length < 6) {
            return res.status(400).send(renderResetPasswordForm(token, 'Password must be at least 6 characters.'));
        }

        const userId = await findUserByResetToken(token);
        if (!userId) {
            return res.status(400).send(renderMessagePage('Link Expired', 'This password reset link is invalid or has expired. Please request a new one.'));
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        await pool.query(
            'UPDATE users SET password = $1, reset_token = NULL, reset_token_expires = NULL WHERE id = $2',
            [hashedPassword, userId]
        );

        res.send(renderMessagePage('Password Reset', 'Your password has been reset successfully. You can now log in with your new password.', true));
    } catch (error) {
        console.error('Reset password error:', error);
        res.status(500).send(renderMessagePage('Error', 'Something went wrong. Please try again later.'));
    }
});

// Update the logged-in user's profile (full name, phone)
app.put('/api/users/profile', authenticateToken, async (req, res) => {
    try {
        const { fullName, phone } = req.body;

        if (!fullName || !phone) {
            return res.status(400).json({ success: false, message: 'Full name and phone are required' });
        }

        const duplicatePhone = await pool.query(
            'SELECT id FROM users WHERE phone = $1 AND id != $2',
            [phone, req.user.id]
        );
        if (duplicatePhone.rows.length > 0) {
            return res.status(400).json({ success: false, message: 'This phone number is already in use' });
        }

        const result = await pool.query(
            'UPDATE users SET full_name = $1, phone = $2 WHERE id = $3 RETURNING id, phone, full_name, role, status',
            [fullName, phone, req.user.id]
        );

        res.json({ success: true, user: result.rows[0] });
    } catch (error) {
        console.error('Profile update error:', error);
        res.status(500).json({ success: false, message: 'Failed to update profile' });
    }
});

// Change the logged-in user's password
app.post('/api/auth/change-password', authenticateToken, async (req, res) => {
    try {
        const { currentPassword, newPassword } = req.body;

        if (!currentPassword || !newPassword) {
            return res.status(400).json({ success: false, message: 'Current and new password are required' });
        }

        if (newPassword.length < 6) {
            return res.status(400).json({ success: false, message: 'New password must be at least 6 characters long' });
        }

        const result = await pool.query('SELECT password FROM users WHERE id = $1', [req.user.id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        const validPassword = await bcrypt.compare(currentPassword, result.rows[0].password);
        if (!validPassword) {
            return res.status(401).json({ success: false, message: 'Current password is incorrect' });
        }

        const hashedPassword = await bcrypt.hash(newPassword, 10);
        await pool.query('UPDATE users SET password = $1 WHERE id = $2', [hashedPassword, req.user.id]);

        res.json({ success: true, message: 'Password changed successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ success: false, message: 'Failed to change password' });
    }
});

// Companies routes
/**
 * Route to get the list of companies.
 * @param {object} req - The request object.
 * @param {object} res - The response object.
 */
app.get('/api/companies', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM companies ORDER BY name');
        res.json({ success: true, companies: result.rows });
    } catch (error) {
        console.error('Companies fetch error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch companies' });
    }
});

// Routes routes
app.get('/api/routes', authenticateToken, async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM routes');
        res.json({ success: true, routes: result.rows });
    } catch (error) {
        console.error('Routes fetch error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch routes' });
    }
});

// Ships routes
app.get('/api/ships/:companyId', authenticateToken, async (req, res) => {
    try {
        const { companyId } = req.params;
        const result = await pool.query(
            'SELECT * FROM ships WHERE company_id = $1 ORDER BY name',
            [companyId]
        );
        res.json({ success: true, ships: result.rows });
    } catch (error) {
        console.error('Ships fetch error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch ships' });
    }
});

// Schedules routes
app.get('/api/schedules', authenticateToken, async (req, res) => {
    try {
        const { shipId, routeId, date } = req.query;
        let query = `
            SELECT s.*, sh.name as ship_name, sh.capacity, r.from_location, r.to_location, c.name as company_name
            FROM schedules s
            JOIN ships sh ON s.ship_id = sh.id
            JOIN routes r ON s.route_id = r.id
            JOIN companies c ON sh.company_id = c.id
            WHERE 1=1
        `;
        const params = [];
        let paramCount = 0;

        if (shipId) {
            paramCount++;
            query += ` AND s.ship_id = $${paramCount}`;
            params.push(shipId);
        }

        if (routeId) {
            paramCount++;
            query += ` AND s.route_id = $${paramCount}`;
            params.push(routeId);
        }

        if (date) {
            paramCount++;
            query += ` AND s.departure_date = $${paramCount}`;
            params.push(date);
        }

        query += ' ORDER BY s.departure_date, s.departure_time';

        const result = await pool.query(query, params);
        res.json({ success: true, schedules: result.rows });
    } catch (error) {
        console.error('Schedules fetch error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch schedules' });
    }
});

// --- Airtel Money Collections integration ---
//
// This is the only one of the three payment methods this app offers (Airtel, M-Pesa,
// Orange Money) that has a real integration. Orange Money DRC and M-Pesa DRC both
// require completing an in-country merchant/business onboarding process before any API
// access exists at all -- there's no self-serve sandbox to build against, so those two
// remain simulated (see the paymentMethod branch in POST /api/bookings below).
//
// Built against Airtel's documented Collections/Request-to-Pay contract (OAuth2
// client-credentials, POST /merchant/v1/payments/, GET /standard/v1/payments/:id), but
// never tested against a real Airtel sandbox -- that requires signing up at
// https://developers.airtel.africa/ for a client_id/client_secret, which only whoever
// runs this business can do. Two things specifically need verifying once real
// credentials exist:
//   1. AIRTEL_COUNTRY/AIRTEL_CURRENCY below default to DRC's ISO codes (CD/CDF), but
//      the app's prices are all in raw USD-looking numbers ($25 etc.) -- confirm with
//      Airtel's DRC merchant docs whether USD-denominated collection requests are
//      supported, or whether amounts need converting to CDF first.
//   2. The exact JSON shape of the status-check response varies between examples found
//      for this API (some show a flat `transaction_status` field, others nest it under
//      `data.transaction.status`) -- extractAirtelStatus() below checks both, but this
//      needs a real sandbox call to confirm which one Airtel actually returns.
const AIRTEL_CLIENT_ID = process.env.AIRTEL_CLIENT_ID;
const AIRTEL_CLIENT_SECRET = process.env.AIRTEL_CLIENT_SECRET;
const AIRTEL_COUNTRY = process.env.AIRTEL_COUNTRY || 'CD';
const AIRTEL_CURRENCY = process.env.AIRTEL_CURRENCY || 'CDF';
const AIRTEL_BASE_URL = process.env.AIRTEL_ENV === 'production'
    ? 'https://openapi.airtel.africa'
    : 'https://openapiuat.airtel.africa';

const airtelConfigured = () => Boolean(AIRTEL_CLIENT_ID && AIRTEL_CLIENT_SECRET);

let airtelTokenCache = { token: null, expiresAt: 0 };

const getAirtelAccessToken = async () => {
    if (airtelTokenCache.token && Date.now() < airtelTokenCache.expiresAt) {
        return airtelTokenCache.token;
    }

    const response = await axios.post(`${AIRTEL_BASE_URL}/auth/oauth2/token`, {
        client_id: AIRTEL_CLIENT_ID,
        client_secret: AIRTEL_CLIENT_SECRET,
        grant_type: 'client_credentials'
    }, { headers: { 'Content-Type': 'application/json' } });

    const { access_token, expires_in } = response.data;
    airtelTokenCache = {
        token: access_token,
        expiresAt: Date.now() + (Math.max(expires_in - 60, 60)) * 1000
    };

    return access_token;
};

/**
 * Sends a payment prompt to the customer's phone (they approve/enter their PIN
 * on-device). Success here only means the prompt was sent -- it says nothing about
 * whether the customer has approved it. Poll checkAirtelPaymentStatus for the outcome.
 */
const initiateAirtelPayment = async ({ phone, amount, reference }) => {
    const token = await getAirtelAccessToken();

    await axios.post(`${AIRTEL_BASE_URL}/merchant/v1/payments/`, {
        reference,
        subscriber: {
            country: AIRTEL_COUNTRY,
            currency: AIRTEL_CURRENCY,
            msisdn: phone
        },
        transaction: {
            amount,
            country: AIRTEL_COUNTRY,
            currency: AIRTEL_CURRENCY,
            id: reference
        }
    }, {
        headers: {
            Authorization: `Bearer ${token}`,
            'X-Country': AIRTEL_COUNTRY,
            'X-Currency': AIRTEL_CURRENCY,
            'Content-Type': 'application/json'
        }
    });
};

// See the file-header comment above -- the response shape isn't confirmed against a
// real account, so this checks the field paths seen in different examples of this API
// and falls back to "processing" (never falls back to completed/failed) on anything
// unrecognized, so an unexpected response shape can't accidentally complete or cancel
// a real payment.
const extractAirtelStatus = (data) => {
    const code = data?.transaction_status || data?.data?.transaction?.status || data?.status?.code;
    if (code === 'TS') return 'completed';
    if (code === 'TF') return 'failed';
    return 'processing';
};

const checkAirtelPaymentStatus = async (reference) => {
    const token = await getAirtelAccessToken();

    const response = await axios.get(`${AIRTEL_BASE_URL}/standard/v1/payments/${reference}`, {
        headers: {
            Authorization: `Bearer ${token}`,
            'X-Country': AIRTEL_COUNTRY,
            'X-Currency': AIRTEL_CURRENCY
        }
    });

    return extractAirtelStatus(response.data);
};

// Releases a booking's seat and marks it cancelled -- used when a payment never
// completes (Airtel status resolves to failed, or initiation itself errors out).
const releaseFailedBookingPayment = async (bookingId, scheduleId) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        await client.query(
            "UPDATE bookings SET payment_status = 'failed', booking_status = 'cancelled' WHERE id = $1",
            [bookingId]
        );
        await client.query('UPDATE schedules SET available_seats = available_seats + 1 WHERE id = $1', [scheduleId]);
        await client.query('COMMIT');
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Failed to release booking after payment failure:', error);
    } finally {
        client.release();
    }
};

// Bookings routes
/**
 * Route to create a new booking.
 * @param {object} req - The request object.
 * @param {object} res - The response object.
 */
app.post('/api/bookings', authenticateToken, async (req, res) => {
    const client = await pool.connect();
    try {
        const { scheduleId, ticketClass, paymentMethod } = req.body;
        const userId = req.user.id;

        await client.query('BEGIN');

        // Get schedule details and price
        const scheduleResult = await client.query(`
            SELECT s.*, sh.name as ship_name, r.from_location, r.to_location, c.name as company_name
            FROM schedules s
            JOIN ships sh ON s.ship_id = sh.id
            JOIN routes r ON s.route_id = r.id
            JOIN companies c ON sh.company_id = c.id
            WHERE s.id = $1
        `, [scheduleId]);

        if (scheduleResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ success: false, message: 'Schedule not found' });
        }

        const schedule = scheduleResult.rows[0];
        let price;

        switch (ticketClass) {
            case 'normal':
                price = schedule.price_normal;
                break;
            case 'middle':
                price = schedule.price_middle;
                break;
            case 'vip':
                price = schedule.price_vip;
                break;
            default:
                await client.query('ROLLBACK');
                return res.status(400).json({ success: false, message: 'Invalid ticket class' });
        }

        // Atomically claim a seat -- fails if the schedule is already full
        const seatUpdate = await client.query(
            'UPDATE schedules SET available_seats = available_seats - 1 WHERE id = $1 AND available_seats > 0 RETURNING available_seats',
            [scheduleId]
        );

        if (seatUpdate.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(400).json({ success: false, message: 'This schedule is fully booked' });
        }

        // Generate QR code data and a payment reference (also used as Airtel's transaction id)
        const qrData = `TICKET_${Date.now()}_${userId}_${scheduleId}`;
        const paymentReference = `TXN${Date.now()}${userId}${scheduleId}`;

        // Insert booking
        const bookingResult = await client.query(`
            INSERT INTO bookings (user_id, schedule_id, ticket_class, price, payment_method, payment_reference, qr_code)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *
        `, [userId, scheduleId, ticketClass, price, paymentMethod, paymentReference, qrData]);

        await client.query('COMMIT');

        const booking = bookingResult.rows[0];

        if (paymentMethod === 'airtel' && airtelConfigured()) {
            try {
                await initiateAirtelPayment({ phone: req.user.phone, amount: price, reference: paymentReference });
                await pool.query("UPDATE bookings SET payment_status = 'processing' WHERE id = $1", [booking.id]);
                booking.payment_status = 'processing';
            } catch (paymentError) {
                console.error('Airtel payment initiation error:', paymentError.response?.data || paymentError.message);
                await releaseFailedBookingPayment(booking.id, scheduleId);
                return res.status(502).json({ success: false, message: 'Failed to send the payment request to your phone. Please try again.' });
            }
        } else {
            // M-Pesa, Orange Money, and Airtel-without-configured-credentials remain simulated
            await pool.query("UPDATE bookings SET payment_status = 'completed' WHERE id = $1", [booking.id]);
            booking.payment_status = 'completed';
        }

        res.json({
            success: true,
            message: 'Booking created successfully',
            booking,
            schedule: schedule
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Booking creation error:', error);
        res.status(500).json({ success: false, message: 'Failed to create booking' });
    } finally {
        client.release();
    }
});

// Poll a booking's payment status. For Airtel bookings still "processing", this
// actively re-checks with Airtel and updates the row before responding -- the frontend
// polls this endpoint rather than trusting the (unverified) webhook shape alone.
app.get('/api/bookings/:id/payment-status', authenticateToken, async (req, res) => {
    try {
        const { id } = req.params;

        const result = await pool.query('SELECT * FROM bookings WHERE id = $1', [id]);
        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }

        const booking = result.rows[0];
        if (booking.user_id !== req.user.id) {
            return res.status(403).json({ success: false, message: 'You can only check your own bookings' });
        }

        if (booking.payment_method === 'airtel' && booking.payment_status === 'processing' && airtelConfigured()) {
            const status = await checkAirtelPaymentStatus(booking.payment_reference);

            if (status === 'completed') {
                await pool.query("UPDATE bookings SET payment_status = 'completed' WHERE id = $1", [id]);
                booking.payment_status = 'completed';
            } else if (status === 'failed') {
                await releaseFailedBookingPayment(booking.id, booking.schedule_id);
                booking.payment_status = 'failed';
                booking.booking_status = 'cancelled';
            }
        }

        res.json({ success: true, paymentStatus: booking.payment_status, bookingStatus: booking.booking_status });
    } catch (error) {
        console.error('Payment status check error:', error);
        res.status(500).json({ success: false, message: 'Failed to check payment status' });
    }
});

// Best-effort webhook receiver -- see the Airtel integration comment above re: the
// unverified callback payload shape. Polling via payment-status above is authoritative;
// this just lets Airtel push an update sooner when the shape happens to match.
app.post('/api/payments/airtel/callback', async (req, res) => {
    try {
        console.log('Airtel webhook received:', JSON.stringify(req.body));

        const reference = req.body?.transaction?.id || req.body?.data?.transaction?.id;
        const status = extractAirtelStatus(req.body);

        if (reference && status === 'completed') {
            await pool.query(
                "UPDATE bookings SET payment_status = 'completed' WHERE payment_reference = $1 AND payment_status = 'processing'",
                [reference]
            );
        } else if (reference && status === 'failed') {
            const booking = await pool.query('SELECT id, schedule_id FROM bookings WHERE payment_reference = $1 AND payment_status = $2', [reference, 'processing']);
            if (booking.rows.length > 0) {
                await releaseFailedBookingPayment(booking.rows[0].id, booking.rows[0].schedule_id);
            }
        }

        res.status(200).json({ success: true });
    } catch (error) {
        console.error('Airtel webhook error:', error);
        res.status(200).json({ success: true }); // ack anyway -- we don't want Airtel retry-storming us over our own bug
    }
});

app.get('/api/bookings', authenticateToken, async (req, res) => {
    try {
        const userId = req.user.id;
        const { status } = req.query;

        let query = `
            SELECT b.*, s.departure_date, s.departure_time, s.arrival_time,
                   sh.name as ship_name, r.from_location, r.to_location, c.name as company_name
            FROM bookings b
            JOIN schedules s ON b.schedule_id = s.id
            JOIN ships sh ON s.ship_id = sh.id
            JOIN routes r ON s.route_id = r.id
            JOIN companies c ON sh.company_id = c.id
            WHERE b.user_id = $1
        `;
        const params = [userId];

        if (status && status !== 'all') {
            query += ` AND b.booking_status = $2`;
            params.push(status);
        }

        query += ' ORDER BY b.created_at DESC';

        const result = await pool.query(query, params);
        res.json({ success: true, bookings: result.rows });
    } catch (error) {
        console.error('Bookings fetch error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch bookings' });
    }
});

// Cancel a booking (owner only, upcoming bookings only)
app.put('/api/bookings/:id/cancel', authenticateToken, async (req, res) => {
    const client = await pool.connect();
    try {
        const { id } = req.params;

        await client.query('BEGIN');

        const bookingResult = await client.query(`
            SELECT b.*, s.departure_date, s.departure_time
            FROM bookings b
            JOIN schedules s ON b.schedule_id = s.id
            WHERE b.id = $1
        `, [id]);

        if (bookingResult.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ success: false, message: 'Booking not found' });
        }

        const booking = bookingResult.rows[0];

        if (booking.user_id !== req.user.id) {
            await client.query('ROLLBACK');
            return res.status(403).json({ success: false, message: 'You can only cancel your own bookings' });
        }

        if (booking.booking_status !== 'booked') {
            await client.query('ROLLBACK');
            return res.status(400).json({ success: false, message: `Cannot cancel a ${booking.booking_status} booking` });
        }

        // booking.departure_date is a DATE column returned as a Date at local midnight;
        // read it back through local-timezone getters rather than the UTC ISO string,
        // or the calendar day comes out off by one.
        const [depHours, depMinutes] = booking.departure_time.split(':').map(Number);
        const departure = new Date(
            booking.departure_date.getFullYear(),
            booking.departure_date.getMonth(),
            booking.departure_date.getDate(),
            depHours,
            depMinutes
        );
        if (departure <= new Date()) {
            await client.query('ROLLBACK');
            return res.status(400).json({ success: false, message: 'Cannot cancel a booking that has already departed' });
        }

        await client.query('UPDATE bookings SET booking_status = $1 WHERE id = $2', ['cancelled', id]);
        await client.query('UPDATE schedules SET available_seats = available_seats + 1 WHERE id = $1', [booking.schedule_id]);

        await client.query('COMMIT');

        res.json({ success: true, message: 'Booking cancelled successfully' });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Booking cancellation error:', error);
        res.status(500).json({ success: false, message: 'Failed to cancel booking' });
    } finally {
        client.release();
    }
});

// Admin routes
app.get('/api/admin/users', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }

        const result = await pool.query(`
            SELECT id, phone, full_name, id_photo, role, status, created_at
            FROM users
            WHERE role = 'user'
            ORDER BY created_at DESC
        `);

        res.json({ success: true, users: result.rows });
    } catch (error) {
        console.error('Users fetch error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch users' });
    }
});

app.put('/api/admin/users/:userId/status', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }

        const { userId } = req.params;
        const { status } = req.body;

        await pool.query(
            'UPDATE users SET status = $1 WHERE id = $2',
            [status, userId]
        );

        res.json({ success: true, message: 'User status updated successfully' });
    } catch (error) {
        console.error('User status update error:', error);
        res.status(500).json({ success: false, message: 'Failed to update user status' });
    }
});

// Super Admin routes
app.post('/api/super-admin/companies', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Super admin access required' });
        }

        const { name } = req.body;
        const result = await pool.query(
            'INSERT INTO companies (name) VALUES ($1) RETURNING *',
            [name]
        );

        res.json({ success: true, company: result.rows[0] });
    } catch (error) {
        console.error('Company creation error:', error);
        res.status(500).json({ success: false, message: 'Failed to create company' });
    }
});

app.post('/api/super-admin/ships', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Super admin access required' });
        }

        const { companyId, name, capacity } = req.body;
        const result = await pool.query(
            'INSERT INTO ships (company_id, name, capacity) VALUES ($1, $2, $3) RETURNING *',
            [companyId, name, capacity || 100]
        );

        res.json({ success: true, ship: result.rows[0] });
    } catch (error) {
        console.error('Ship creation error:', error);
        res.status(500).json({ success: false, message: 'Failed to create ship' });
    }
});

// Admin schedule management endpoints (both admin and super_admin can manage schedules)
app.get('/api/admin/schedules', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }

        const result = await pool.query(`
            SELECT s.*, sh.name as ship_name, r.from_location, r.to_location, c.name as company_name
            FROM schedules s
            JOIN ships sh ON s.ship_id = sh.id
            JOIN routes r ON s.route_id = r.id
            JOIN companies c ON sh.company_id = c.id
            ORDER BY s.departure_date DESC, s.departure_time DESC
        `);

        res.json({ success: true, schedules: result.rows });
    } catch (error) {
        console.error('Schedules fetch error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch schedules' });
    }
});

app.post('/api/admin/schedules', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }

        const { shipId, routeId, departureTime, departureDate, arrivalTime, priceNormal, priceMiddle, priceVip } = req.body;

        const shipResult = await pool.query('SELECT capacity FROM ships WHERE id = $1', [shipId]);
        if (shipResult.rows.length === 0) {
            return res.status(400).json({ success: false, message: 'Ship not found' });
        }
        const availableSeats = shipResult.rows[0].capacity;

        const result = await pool.query(`
            INSERT INTO schedules (ship_id, route_id, departure_time, departure_date, arrival_time, price_normal, price_middle, price_vip, available_seats)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `, [shipId, routeId, departureTime, departureDate, arrivalTime, priceNormal, priceMiddle, priceVip, availableSeats]);

        res.json({ success: true, schedule: result.rows[0], message: 'Schedule created successfully' });
    } catch (error) {
        console.error('Schedule creation error:', error);
        res.status(500).json({ success: false, message: 'Failed to create schedule' });
    }
});

app.put('/api/admin/schedules/:id', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }

        const { id } = req.params;
        const { shipId, routeId, departureTime, departureDate, arrivalTime, priceNormal, priceMiddle, priceVip } = req.body;
        
        const result = await pool.query(`
            UPDATE schedules 
            SET ship_id = $1, route_id = $2, departure_time = $3, departure_date = $4, 
                arrival_time = $5, price_normal = $6, price_middle = $7, price_vip = $8
            WHERE id = $9
            RETURNING *
        `, [shipId, routeId, departureTime, departureDate, arrivalTime, priceNormal, priceMiddle, priceVip, id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Schedule not found' });
        }

        res.json({ success: true, schedule: result.rows[0], message: 'Schedule updated successfully' });
    } catch (error) {
        console.error('Schedule update error:', error);
        res.status(500).json({ success: false, message: 'Failed to update schedule' });
    }
});

app.delete('/api/admin/schedules/:id', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'admin' && req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Admin access required' });
        }

        const { id } = req.params;
        
        // Check if schedule has any bookings
        const bookingsCheck = await pool.query('SELECT COUNT(*) FROM bookings WHERE schedule_id = $1', [id]);
        if (parseInt(bookingsCheck.rows[0].count) > 0) {
            return res.status(400).json({ 
                success: false, 
                message: 'Cannot delete schedule with existing bookings' 
            });
        }

        const result = await pool.query('DELETE FROM schedules WHERE id = $1 RETURNING *', [id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'Schedule not found' });
        }

        res.json({ success: true, message: 'Schedule deleted successfully' });
    } catch (error) {
        console.error('Schedule deletion error:', error);
        res.status(500).json({ success: false, message: 'Failed to delete schedule' });
    }
});

// Super admin schedule endpoints (kept for backward compatibility)
app.post('/api/super-admin/schedules', authenticateToken, async (req, res) => {
    try {
        if (req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Super admin access required' });
        }

        const { shipId, routeId, departureTime, departureDate, arrivalTime, priceNormal, priceMiddle, priceVip } = req.body;

        const shipResult = await pool.query('SELECT capacity FROM ships WHERE id = $1', [shipId]);
        if (shipResult.rows.length === 0) {
            return res.status(400).json({ success: false, message: 'Ship not found' });
        }
        const availableSeats = shipResult.rows[0].capacity;

        const result = await pool.query(`
            INSERT INTO schedules (ship_id, route_id, departure_time, departure_date, arrival_time, price_normal, price_middle, price_vip, available_seats)
            VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING *
        `, [shipId, routeId, departureTime, departureDate, arrivalTime, priceNormal, priceMiddle, priceVip, availableSeats]);

        res.json({ success: true, schedule: result.rows[0] });
    } catch (error) {
        console.error('Schedule creation error:', error);
        res.status(500).json({ success: false, message: 'Failed to create schedule' });
    }
});

// --- User Management Routes (Admin Only) ---

// Get all users
app.get('/api/admin/users', authenticateToken, authorizeAdmin, async (req, res) => {
    try {
        const result = await pool.query('SELECT id, full_name, email, phone, role, status FROM users ORDER BY created_at DESC');
        res.json({ success: true, users: result.rows });
    } catch (error) {
        console.error('Error fetching users:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch users' });
    }
});

// Update a user
app.put('/api/admin/users/:id', authenticateToken, authorizeAdmin, async (req, res) => {
    try {
        const { id } = req.params;
        const { fullName, email, phone, role, status } = req.body;

        // Fetch the user to check their current role
        const userToUpdate = await pool.query('SELECT role FROM users WHERE id = $1', [id]);
        if (userToUpdate.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Prevent a super_admin from being demoted by an admin
        if (userToUpdate.rows[0].role === 'super_admin' && req.user.role !== 'super_admin') {
            return res.status(403).json({ success: false, message: 'Only a Super Admin can modify another Super Admin.' });
        }

        const result = await pool.query(`
            UPDATE users
            SET full_name = $1, email = $2, phone = $3, role = $4, status = $5
            WHERE id = $6
            RETURNING id, full_name, email, phone, role, status
        `, [fullName, email, phone, role, status, id]);

        if (result.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        res.json({ success: true, user: result.rows[0] });
    } catch (error) {
        console.error('Error updating user:', error);
        res.status(500).json({ success: false, message: 'Failed to update user' });
    }
});

// Delete a user
app.delete('/api/admin/users/:id', authenticateToken, authorizeAdmin, async (req, res) => {
    try {
        const { id } = req.params;

        // Fetch the user to check their role before deleting
        const userToDelete = await pool.query('SELECT role FROM users WHERE id = $1', [id]);
        if (userToDelete.rows.length === 0) {
            return res.status(404).json({ success: false, message: 'User not found' });
        }

        // Prevent a super_admin from being deleted
        if (userToDelete.rows[0].role === 'super_admin') {
            return res.status(400).json({ success: false, message: 'Cannot delete a Super Admin account.' });
        }

        await pool.query('DELETE FROM users WHERE id = $1', [id]);
        res.json({ success: true, message: 'User deleted successfully' });
    } catch (error) {
        console.error('Error deleting user:', error);
        // Handle foreign key constraints, e.g., if user has bookings
        if (error.code === '23503') {
            return res.status(400).json({ success: false, message: 'Cannot delete user because they have existing bookings. Consider deactivating the account instead.' });
        }
        res.status(500).json({ success: false, message: 'Failed to delete user' });
    }
});


// Serve uploaded files
app.use('/uploads', express.static('uploads'));

// Start server
app.listen(PORT, '0.0.0.0', async () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
    await initializeDatabase();
});
