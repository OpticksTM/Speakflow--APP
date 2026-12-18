const { Pool } = require('pg');

const enabled = Boolean(process.env.DATABASE_URL || process.env.DB_NAME || process.env.DB_HOST || process.env.DB_USER);
const pool = enabled ? new Pool({
    connectionString: process.env.DATABASE_URL,
    user: process.env.DB_USER,
    host: process.env.DB_HOST,
    database: process.env.DB_NAME,
    password: process.env.DB_PASSWORD,
    port: process.env.DB_PORT,
    connectionTimeoutMillis: 2000,
    query_timeout: 2000
}) : null;

pool?.on('error', error => console.warn('Conexão com PostgreSQL interrompida:', error.code || error.name));

module.exports = { enabled, query: (text, params) => pool.query(text, params) };
