const { Pool } = require('pg');

// Database configuration
const pool = new Pool({
    host: process.env.PGHOST || 'localhost',
    port: process.env.PGPORT || 5432,
    database: process.env.PGDATABASE || 'bateau_mobile',
    user: process.env.PGUSER || 'postgres',
    password: process.env.PGPASSWORD || '',
    connectionString: process.env.DATABASE_URL,
    ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// Test database connection
/**
 * Tests the database connection.
 * @returns {Promise<boolean>} True if the connection is successful, false otherwise.
 */
const testConnection = async () => {
    try {
        const client = await pool.connect();
        console.log('Database connected successfully');
        client.release();
        return true;
    } catch (error) {
        console.error('Database connection error:', error.message);
        return false;
    }
};

// Execute query with error handling
/**
 * Executes a SQL query.
 * @param {string} text - The SQL query text.
 * @param {Array} params - The parameters for the query.
 * @returns {Promise<object>} The result of the query.
 */
const query = async (text, params) => {
    try {
        const start = Date.now();
        const result = await pool.query(text, params);
        const duration = Date.now() - start;
        console.log('Executed query', { text, duration, rows: result.rowCount });
        return result;
    } catch (error) {
        console.error('Database query error:', error);
        throw error;
    }
};

// Transaction wrapper
/**
 * Executes a transaction.
 * @param {function} callback - The callback function to execute within the transaction.
 * @returns {Promise<object>} The result of the transaction.
 */
const transaction = async (callback) => {
    const client = await pool.connect();
    try {
        await client.query('BEGIN');
        const result = await callback(client);
        await client.query('COMMIT');
        return result;
    } catch (error) {
        await client.query('ROLLBACK');
        throw error;
    } finally {
        client.release();
    }
};

// Database schema initialization
/**
 * Initializes the database schema by creating tables and indexes.
 * @returns {Promise<boolean>} True if the schema is initialized successfully, false otherwise.
 */
const initSchema = async () => {
    try {
        // Create users table
        await query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                phone VARCHAR(20) UNIQUE NOT NULL,
                full_name VARCHAR(255) NOT NULL,
                id_photo VARCHAR(255),
                password VARCHAR(255) NOT NULL,
                role VARCHAR(20) DEFAULT 'user' CHECK (role IN ('user', 'admin', 'super_admin')),
                status VARCHAR(20) DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create companies table
        await query(`
            CREATE TABLE IF NOT EXISTS companies (
                id SERIAL PRIMARY KEY,
                name VARCHAR(255) NOT NULL UNIQUE,
                logo VARCHAR(255),
                description TEXT,
                active BOOLEAN DEFAULT true,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create ships table
        await query(`
            CREATE TABLE IF NOT EXISTS ships (
                id SERIAL PRIMARY KEY,
                company_id INTEGER REFERENCES companies(id) ON DELETE CASCADE,
                name VARCHAR(255) NOT NULL,
                capacity INTEGER DEFAULT 100 CHECK (capacity > 0),
                active BOOLEAN DEFAULT true,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(company_id, name)
            )
        `);

        // Create routes table
        await query(`
            CREATE TABLE IF NOT EXISTS routes (
                id SERIAL PRIMARY KEY,
                from_location VARCHAR(100) NOT NULL,
                to_location VARCHAR(100) NOT NULL,
                distance_km INTEGER,
                estimated_duration_hours DECIMAL(4,2),
                active BOOLEAN DEFAULT true,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                UNIQUE(from_location, to_location)
            )
        `);

        // Create schedules table
        await query(`
            CREATE TABLE IF NOT EXISTS schedules (
                id SERIAL PRIMARY KEY,
                ship_id INTEGER REFERENCES ships(id) ON DELETE CASCADE,
                route_id INTEGER REFERENCES routes(id) ON DELETE CASCADE,
                departure_time TIME NOT NULL,
                departure_date DATE NOT NULL,
                arrival_time TIME,
                price_normal DECIMAL(10,2) DEFAULT 0 CHECK (price_normal >= 0),
                price_middle DECIMAL(10,2) DEFAULT 0 CHECK (price_middle >= 0),
                price_vip DECIMAL(10,2) DEFAULT 0 CHECK (price_vip >= 0),
                available_seats INTEGER DEFAULT 100 CHECK (available_seats >= 0),
                active BOOLEAN DEFAULT true,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create bookings table
        await query(`
            CREATE TABLE IF NOT EXISTS bookings (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                schedule_id INTEGER REFERENCES schedules(id) ON DELETE CASCADE,
                ticket_class VARCHAR(20) NOT NULL CHECK (ticket_class IN ('normal', 'middle', 'vip')),
                price DECIMAL(10,2) NOT NULL CHECK (price >= 0),
                payment_method VARCHAR(50) CHECK (payment_method IN ('airtel', 'm-pesa', 'orange')),
                payment_status VARCHAR(20) DEFAULT 'pending' CHECK (payment_status IN ('pending', 'completed', 'failed', 'refunded')),
                booking_status VARCHAR(20) DEFAULT 'booked' CHECK (booking_status IN ('booked', 'completed', 'missed', 'cancelled')),
                qr_code VARCHAR(255) UNIQUE,
                booking_reference VARCHAR(50) UNIQUE,
                notes TEXT,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create announcements table
        await query(`
            CREATE TABLE IF NOT EXISTS announcements (
                id SERIAL PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                message TEXT NOT NULL,
                type VARCHAR(20) DEFAULT 'info' CHECK (type IN ('info', 'warning', 'urgent')),
                target_audience VARCHAR(20) DEFAULT 'all' CHECK (target_audience IN ('all', 'users', 'admins')),
                active BOOLEAN DEFAULT true,
                created_by INTEGER REFERENCES users(id),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                expires_at TIMESTAMP
            )
        `);

        // Create indexes for better performance
        await query('CREATE INDEX IF NOT EXISTS idx_users_phone ON users(phone)');
        await query('CREATE INDEX IF NOT EXISTS idx_users_status ON users(status)');
        await query('CREATE INDEX IF NOT EXISTS idx_schedules_date ON schedules(departure_date)');
        await query('CREATE INDEX IF NOT EXISTS idx_schedules_ship_route ON schedules(ship_id, route_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id)');
        await query('CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(booking_status)');
        await query('CREATE INDEX IF NOT EXISTS idx_bookings_qr ON bookings(qr_code)');

        // Create triggers for updated_at
        await query(`
            CREATE OR REPLACE FUNCTION update_updated_at_column()
            RETURNS TRIGGER AS $$
            BEGIN
                NEW.updated_at = CURRENT_TIMESTAMP;
                RETURN NEW;
            END;
            $$ language 'plpgsql';
        `);

        const tables = ['users', 'companies', 'ships', 'routes', 'schedules', 'bookings', 'announcements'];
        for (const table of tables) {
            await query(`
                DROP TRIGGER IF EXISTS update_${table}_updated_at ON ${table};
                CREATE TRIGGER update_${table}_updated_at
                    BEFORE UPDATE ON ${table}
                    FOR EACH ROW
                    EXECUTE FUNCTION update_updated_at_column();
            `);
        }

        console.log('Database schema initialized successfully');
        return true;
    } catch (error) {
        console.error('Schema initialization error:', error);
        throw error;
    }
};

// Seed default data
/**
 * Seeds the database with initial data.
 */
const seedData = async () => {
    try {
        // Check if data already exists
        const companiesCount = await query('SELECT COUNT(*) FROM companies');
        if (parseInt(companiesCount.rows[0].count) > 0) {
            console.log('Database already seeded');
            return;
        }

        await transaction(async (client) => {
            // Insert companies
            const companies = [
                { name: 'Emmanuel', description: 'Premium lake transport service' },
                { name: 'Akonkwa', description: 'Reliable ferry services since 1995' },
                { name: 'Lake Express', description: 'Fast and comfortable journeys' },
                { name: 'Blue Waters', description: 'Your trusted maritime partner' }
            ];

            const insertedCompanies = [];
            for (const company of companies) {
                const result = await client.query(
                    'INSERT INTO companies (name, description) VALUES ($1, $2) RETURNING *',
                    [company.name, company.description]
                );
                insertedCompanies.push(result.rows[0]);
            }

            // Insert routes
            const routes = [
                { from: 'Goma', to: 'Bukavu', distance: 150, duration: 4.5 },
                { from: 'Bukavu', to: 'Goma', distance: 150, duration: 4.5 }
            ];

            const insertedRoutes = [];
            for (const route of routes) {
                const result = await client.query(
                    'INSERT INTO routes (from_location, to_location, distance_km, estimated_duration_hours) VALUES ($1, $2, $3, $4) RETURNING *',
                    [route.from, route.to, route.distance, route.duration]
                );
                insertedRoutes.push(result.rows[0]);
            }

            // Insert ships
            const ships = [];
            for (const company of insertedCompanies) {
                for (let i = 1; i <= 2; i++) {
                    const result = await client.query(
                        'INSERT INTO ships (company_id, name, capacity) VALUES ($1, $2, $3) RETURNING *',
                        [company.id, `${company.name} ${i}`, 150 + (i * 50)]
                    );
                    ships.push(result.rows[0]);
                }
            }

            // Insert sample schedules for the next 7 days
            const today = new Date();
            for (let day = 0; day < 7; day++) {
                const scheduleDate = new Date(today);
                scheduleDate.setDate(today.getDate() + day);
                const dateString = scheduleDate.toISOString().split('T')[0];

                for (const ship of ships) {
                    for (const route of insertedRoutes) {
                        // Morning schedule
                        await client.query(`
                            INSERT INTO schedules (ship_id, route_id, departure_time, departure_date, arrival_time, price_normal, price_middle, price_vip, available_seats)
                            VALUES ($1, $2, '08:00', $3, '12:30', 25.00, 40.00, 60.00, $4)
                        `, [ship.id, route.id, dateString, ship.capacity]);

                        // Afternoon schedule
                        await client.query(`
                            INSERT INTO schedules (ship_id, route_id, departure_time, departure_date, arrival_time, price_normal, price_middle, price_vip, available_seats)
                            VALUES ($1, $2, '14:00', $3, '18:30', 25.00, 40.00, 60.00, $4)
                        `, [ship.id, route.id, dateString, ship.capacity]);
                    }
                }
            }
        });

        console.log('Database seeded successfully');
    } catch (error) {
        console.error('Data seeding error:', error);
        throw error;
    }
};

// User management functions
/**
 * An object containing functions for user management.
 */
const userFunctions = {
    create: async (userData) => {
        const { phone, fullName, password, idPhoto, role = 'user' } = userData;
        return await query(
            'INSERT INTO users (phone, full_name, password, id_photo, role) VALUES ($1, $2, $3, $4, $5) RETURNING *',
            [phone, fullName, password, idPhoto, role]
        );
    },

    findByPhone: async (phone) => {
        const result = await query('SELECT * FROM users WHERE phone = $1', [phone]);
        return result.rows[0];
    },

    findById: async (id) => {
        const result = await query('SELECT * FROM users WHERE id = $1', [id]);
        return result.rows[0];
    },

    updateStatus: async (id, status) => {
        return await query('UPDATE users SET status = $1 WHERE id = $2', [status, id]);
    },

    getPendingUsers: async () => {
        const result = await query(
            'SELECT id, phone, full_name, id_photo, created_at FROM users WHERE status = $1 ORDER BY created_at DESC',
            ['pending']
        );
        return result.rows;
    }
};

// Booking management functions
/**
 * An object containing functions for booking management.
 */
const bookingFunctions = {
    create: async (bookingData) => {
        const { userId, scheduleId, ticketClass, price, paymentMethod, qrCode } = bookingData;
        const bookingReference = `BT${Date.now()}${Math.random().toString(36).substr(2, 4).toUpperCase()}`;
        
        return await query(`
            INSERT INTO bookings (user_id, schedule_id, ticket_class, price, payment_method, qr_code, booking_reference)
            VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *
        `, [userId, scheduleId, ticketClass, price, paymentMethod, qrCode, bookingReference]);
    },

    getUserBookings: async (userId, status = null) => {
        let queryText = `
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
            queryText += ' AND b.booking_status = $2';
            params.push(status);
        }

        queryText += ' ORDER BY s.departure_date DESC, s.departure_time DESC';

        const result = await query(queryText, params);
        return result.rows;
    },

    updateStatus: async (id, status) => {
        return await query('UPDATE bookings SET booking_status = $1 WHERE id = $2', [status, id]);
    },

    findByQRCode: async (qrCode) => {
        const result = await query(`
            SELECT b.*, u.full_name, u.phone,
                   s.departure_date, s.departure_time, s.arrival_time,
                   sh.name as ship_name, r.from_location, r.to_location, c.name as company_name
            FROM bookings b
            JOIN users u ON b.user_id = u.id
            JOIN schedules s ON b.schedule_id = s.id
            JOIN ships sh ON s.ship_id = sh.id
            JOIN routes r ON s.route_id = r.id
            JOIN companies c ON sh.company_id = c.id
            WHERE b.qr_code = $1
        `, [qrCode]);
        return result.rows[0];
    }
};

module.exports = {
    pool,
    query,
    transaction,
    testConnection,
    initSchema,
    seedData,
    userFunctions,
    bookingFunctions
};
