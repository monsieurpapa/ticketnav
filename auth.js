const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const { userFunctions } = require('./database');

const JWT_SECRET = process.env.JWT_SECRET || 'bateau-mobile-secret-key-2024';
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';
const BCRYPT_ROUNDS = 12;

// Generate JWT token
/**
 * Generates a JWT token for a user.
 * @param {object} user - The user object.
 * @returns {string} The generated JWT token.
 */
const generateToken = (user) => {
    const payload = {
        id: user.id,
        phone: user.phone,
        role: user.role,
        status: user.status
    };

    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

// Verify JWT token
/**
 * Verifies a JWT token.
 * @param {string} token - The JWT token to verify.
 * @returns {object} The decoded token payload.
 */
const verifyToken = (token) => {
    try {
        return jwt.verify(token, JWT_SECRET);
    } catch (error) {
        throw new Error('Invalid token');
    }
};

// Hash password
/**
 * Hashes a password using bcrypt.
 * @param {string} password - The password to hash.
 * @returns {Promise<string>} The hashed password.
 */
const hashPassword = async (password) => {
    try {
        const salt = await bcrypt.genSalt(BCRYPT_ROUNDS);
        return await bcrypt.hash(password, salt);
    } catch (error) {
        throw new Error('Password hashing failed');
    }
};

// Compare password
/**
 * Compares a plain password with a hashed password.
 * @param {string} plainPassword - The plain password.
 * @param {string} hashedPassword - The hashed password.
 * @returns {Promise<boolean>} True if the passwords match, false otherwise.
 */
const comparePassword = async (plainPassword, hashedPassword) => {
    try {
        return await bcrypt.compare(plainPassword, hashedPassword);
    } catch (error) {
        throw new Error('Password comparison failed');
    }
};

// Middleware to authenticate requests
/**
 * Middleware to authenticate requests using a JWT token.
 * @param {object} req - The request object.
 * @param {object} res - The response object.
 * @param {function} next - The next middleware function.
 */
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Access token required',
            code: 'NO_TOKEN'
        });
    }

    try {
        const decoded = verifyToken(token);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(403).json({
            success: false,
            message: 'Invalid or expired token',
            code: 'INVALID_TOKEN'
        });
    }
};

// Middleware to check user role
/**
 * Middleware to check if a user has the required role.
 * @param {string|string[]} roles - The required role or roles.
 * @returns {function} The middleware function.
 */
const requireRole = (roles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: 'Authentication required',
                code: 'NO_AUTH'
            });
        }

        const userRole = req.user.role;
        const allowedRoles = Array.isArray(roles) ? roles : [roles];

        if (!allowedRoles.includes(userRole)) {
            return res.status(403).json({
                success: false,
                message: 'Insufficient permissions',
                code: 'INSUFFICIENT_PERMISSIONS',
                required: roles,
                current: userRole
            });
        }

        next();
    };
};

// Middleware to check if user is approved
const requireApproval = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: 'Authentication required',
            code: 'NO_AUTH'
        });
    }

    // Super admins and admins don't need approval
    if (req.user.role === 'super_admin' || req.user.role === 'admin') {
        return next();
    }

    // Regular users need approval
    if (req.user.status !== 'approved') {
        return res.status(403).json({
            success: false,
            message: 'Account pending approval',
            code: 'ACCOUNT_PENDING',
            status: req.user.status
        });
    }

    next();
};

// Register user
/**
 * Registers a new user.
 * @param {object} userData - The user data for registration.
 * @returns {Promise<object>} The result of the registration process.
 */
const register = async (userData) => {
    try {
        const { phone, fullName, password, idPhoto } = userData;

        // Validate input
        if (!phone || !fullName || !password) {
            throw new Error('Phone, full name, and password are required');
        }

        // Check if phone number is valid (basic validation)
        const phoneRegex = /^[0-9+\-\s()]+$/;
        if (!phoneRegex.test(phone)) {
            throw new Error('Invalid phone number format');
        }

        // Check if user already exists
        const existingUser = await userFunctions.findByPhone(phone);
        if (existingUser) {
            throw new Error('Phone number already registered');
        }

        // Hash password
        const hashedPassword = await hashPassword(password);

        // Create user
        const result = await userFunctions.create({
            phone,
            fullName,
            password: hashedPassword,
            idPhoto,
            role: 'user'
        });

        const user = result.rows[0];

        // Generate token
        const token = generateToken(user);

        return {
            success: true,
            message: 'Registration successful. Waiting for admin approval.',
            token,
            user: {
                id: user.id,
                phone: user.phone,
                fullName: user.full_name,
                role: user.role,
                status: user.status
            }
        };
    } catch (error) {
        throw new Error(error.message);
    }
};

// Login user
/**
 * Logs in a user.
 * @param {object} credentials - The user's login credentials.
 * @returns {Promise<object>} The result of the login process.
 */
const login = async (credentials) => {
    try {
        const { phone, password } = credentials;

        // Validate input
        if (!phone || !password) {
            throw new Error('Phone and password are required');
        }

        // Find user
        const user = await userFunctions.findByPhone(phone);
        if (!user) {
            throw new Error('Invalid credentials');
        }

        // Check password
        const isValidPassword = await comparePassword(password, user.password);
        if (!isValidPassword) {
            throw new Error('Invalid credentials');
        }

        // Check if user is approved (except for admins)
        if (user.role === 'user' && user.status !== 'approved') {
            const statusMessages = {
                pending: 'Account pending approval',
                rejected: 'Account has been rejected'
            };
            throw new Error(statusMessages[user.status] || 'Account not approved');
        }

        // Generate token
        const token = generateToken(user);

        return {
            success: true,
            message: 'Login successful',
            token,
            user: {
                id: user.id,
                phone: user.phone,
                fullName: user.full_name,
                role: user.role,
                status: user.status
            }
        };
    } catch (error) {
        throw new Error(error.message);
    }
};

// Verify user token and get current user
const getCurrentUser = async (userId) => {
    try {
        const user = await userFunctions.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        return {
            success: true,
            user: {
                id: user.id,
                phone: user.phone,
                fullName: user.full_name,
                role: user.role,
                status: user.status
            }
        };
    } catch (error) {
        throw new Error(error.message);
    }
};

// Change password
const changePassword = async (userId, oldPassword, newPassword) => {
    try {
        // Validate input
        if (!oldPassword || !newPassword) {
            throw new Error('Old password and new password are required');
        }

        if (newPassword.length < 6) {
            throw new Error('New password must be at least 6 characters long');
        }

        // Find user
        const user = await userFunctions.findById(userId);
        if (!user) {
            throw new Error('User not found');
        }

        // Verify old password
        const isValidPassword = await comparePassword(oldPassword, user.password);
        if (!isValidPassword) {
            throw new Error('Current password is incorrect');
        }

        // Hash new password
        const hashedNewPassword = await hashPassword(newPassword);

        // Update password
        await query(
            'UPDATE users SET password = $1 WHERE id = $2',
            [hashedNewPassword, userId]
        );

        return {
            success: true,
            message: 'Password changed successfully'
        };
    } catch (error) {
        throw new Error(error.message);
    }
};

// Refresh token
const refreshToken = async (oldToken) => {
    try {
        const decoded = verifyToken(oldToken);
        const user = await userFunctions.findById(decoded.id);
        
        if (!user) {
            throw new Error('User not found');
        }

        const newToken = generateToken(user);
        
        return {
            success: true,
            token: newToken,
            user: {
                id: user.id,
                phone: user.phone,
                fullName: user.full_name,
                role: user.role,
                status: user.status
            }
        };
    } catch (error) {
        throw new Error('Token refresh failed');
    }
};

// Validate phone number format
const validatePhoneNumber = (phone) => {
    // Congo phone number patterns
    const congoPatterns = [
        /^(\+243|0)[0-9]{9}$/, // Standard Congo format
        /^243[0-9]{9}$/,       // International without +
        /^[0-9]{10}$/          // Local 10 digit
    ];

    return congoPatterns.some(pattern => pattern.test(phone.replace(/[\s\-()]/g, '')));
};

// Generate secure random password
const generateRandomPassword = (length = 8) => {
    const charset = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < length; i++) {
        password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return password;
};

module.exports = {
    generateToken,
    verifyToken,
    hashPassword,
    comparePassword,
    authenticateToken,
    requireRole,
    requireApproval,
    register,
    login,
    getCurrentUser,
    changePassword,
    refreshToken,
    validatePhoneNumber,
    generateRandomPassword
};
