const mysql = require('mysql2/promise');

const dbConfig = {
    host: 'localhost',
    user: 'root',
    password: 'fahi',
};

let pool;

async function initDB() {
    try {
        // 1. Connect without database to create it if it doesn't exist
        const connection = await mysql.createConnection(dbConfig);
        await connection.query(`CREATE DATABASE IF NOT EXISTS job_portal_db`);
        await connection.end();

        // 2. Create the pool with the database selected
        pool = mysql.createPool({
            ...dbConfig,
            database: 'job_portal_db',
            waitForConnections: true,
            connectionLimit: 10,
            queueLimit: 0
        });

        // 3. Create tables if they don't exist
        const createUsersTable = `
            CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(255) NOT NULL,
                email VARCHAR(255) NOT NULL UNIQUE,
                password VARCHAR(255) NOT NULL,
                description TEXT,
                resume_url VARCHAR(255),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `;

        const createJobsTable = `
            CREATE TABLE IF NOT EXISTS jobs (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                company VARCHAR(255) NOT NULL,
                location VARCHAR(255) NOT NULL,
                description TEXT NOT NULL,
                requirements TEXT,
                image_url VARCHAR(255) DEFAULT '/images/job_icon.png',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `;

        const createApplicationsTable = `
            CREATE TABLE IF NOT EXISTS applications (
                id INT AUTO_INCREMENT PRIMARY KEY,
                user_id INT NOT NULL,
                job_id INT NOT NULL,
                status VARCHAR(50) DEFAULT 'Pending',
                applied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
                FOREIGN KEY (job_id) REFERENCES jobs(id) ON DELETE CASCADE,
                UNIQUE KEY unique_application (user_id, job_id)
            )
        `;

        await pool.query(createUsersTable);
        await pool.query(createJobsTable);
        await pool.query(createApplicationsTable);

        // 4. Seed some initial jobs if table is empty
        const [rows] = await pool.query('SELECT COUNT(*) as count FROM jobs');
        if (rows[0].count === 0) {
            const seedJobs = `
                INSERT INTO jobs (title, company, location, description, requirements) VALUES 
                ('Frontend Developer', 'TechNova Solutions', 'Remote', 'We are looking for a skilled Frontend Developer proficient in React and modern CSS.', '3+ years experience, React, Tailwind CSS'),
                ('Backend Engineer', 'DataFlow Systems', 'New York, NY', 'Join our core backend team to build scalable Node.js microservices.', 'Node.js, Express, MySQL, Docker'),
                ('Full Stack Developer', 'Innovatech', 'San Francisco, CA', 'Full stack role requiring deep knowledge of Javascript from front to back.', 'React, Node.js, MongoDB or MySQL'),
                ('UI/UX Designer', 'Creative Minds', 'Remote', 'Design intuitive and beautiful user interfaces for our next-gen web applications.', 'Figma, Adobe XD, HTML/CSS knowledge is a plus')
            `;
            await pool.query(seedJobs);
            console.log('Seeded initial jobs.');
        }

        console.log('Database initialized successfully.');
        return pool;
    } catch (error) {
        console.error('Error initializing database:', error);
        throw error;
    }
}

function getPool() {
    if (!pool) {
        throw new Error('Database not initialized yet.');
    }
    return pool;
}

module.exports = { initDB, getPool };
