const express = require('express');
const cors = require('cors');
const path = require('path');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { initDB, getPool } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'super_secret_jwt_key_12345'; // In production, use environment variable

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // ✅ FIXED (removed 'public')

// Authentication Middleware
const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];
    
    if (token == null) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err, user) => {
        if (err) return res.sendStatus(403);
        req.user = user;
        next();
    });
};

// API ROUTES

// 1. Register User
app.post('/api/register', async (req, res) => {
    try {
        const { name, email, password, description, resume_url } = req.body;
        const pool = getPool();
        
        // Check if user exists
        const [existingUsers] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        if (existingUsers.length > 0) {
            return res.status(400).json({ error: 'Email already registered.' });
        }

        const hashedPassword = await bcrypt.hash(password, 10);
        
        await pool.query(
            'INSERT INTO users (name, email, password, description, resume_url) VALUES (?, ?, ?, ?, ?)',
            [name, email, hashedPassword, description || '', resume_url || '']
        );
        
        res.status(201).json({ message: 'User registered successfully.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error during registration.' });
    }
});

// 2. Login User
app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        const pool = getPool();
        
        const [users] = await pool.query('SELECT * FROM users WHERE email = ?', [email]);
        if (users.length === 0) {
            return res.status(400).json({ error: 'Invalid email or password.' });
        }

        const user = users[0];
        const validPassword = await bcrypt.compare(password, user.password);
        if (!validPassword) {
            return res.status(400).json({ error: 'Invalid email or password.' });
        }

        const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET, { expiresIn: '24h' });
        res.json({ token, message: 'Login successful.' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error during login.' });
    }
});

// 3. Get User Profile & Applications
app.get('/api/user/profile', authenticateToken, async (req, res) => {
    try {
        const pool = getPool();
        const userId = req.user.id;

        // Get user details
        const [users] = await pool.query('SELECT id, name, email, description, resume_url, created_at FROM users WHERE id = ?', [userId]);
        if (users.length === 0) return res.status(404).json({ error: 'User not found.' });
        
        const user = users[0];

        // Get user's applied jobs
        const [applications] = await pool.query(`
            SELECT a.id, a.status, a.applied_at, j.title, j.company, j.location 
            FROM applications a
            JOIN jobs j ON a.job_id = j.id
            WHERE a.user_id = ?
            ORDER BY a.applied_at DESC
        `, [userId]);

        user.applications = applications;
        user.applied_count = applications.length;

        res.json(user);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error fetching profile.' });
    }
});

// 4. Get all jobs
app.get('/api/jobs', async (req, res) => {
    try {
        const pool = getPool();
        const [jobs] = await pool.query('SELECT * FROM jobs ORDER BY created_at DESC');
        res.json(jobs);
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error fetching jobs.' });
    }
});

// 5. Apply for a job
app.post('/api/jobs/apply', authenticateToken, async (req, res) => {
    try {
        const { job_id } = req.body;
        const userId = req.user.id;
        const pool = getPool();

        // Check if already applied
        const [existing] = await pool.query('SELECT * FROM applications WHERE user_id = ? AND job_id = ?', [userId, job_id]);
        if (existing.length > 0) {
            return res.status(400).json({ error: 'You have already applied for this job.' });
        }

        await pool.query('INSERT INTO applications (user_id, job_id) VALUES (?, ?)', [userId, job_id]);
        res.status(201).json({ message: 'Applied successfully!' });
    } catch (error) {
        console.error(error);
        res.status(500).json({ error: 'Server error applying for job.' });
    }
});

// Serve the index.html for root
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

// Serve dashboard.html
app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// Initialize DB and start server
initDB().then(() => {
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
    });
}).catch(err => {
    console.error('Failed to initialize database. Make sure MySQL is running.', err);
    process.exit(1);
});