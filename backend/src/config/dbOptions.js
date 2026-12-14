const env = require('./env');

// MySQL 8 password login over a plain connection needs the server's public key.
// Fetching it is only safe on this machine, so remote databases must use DB_SSL=true.
const local = ['localhost', '127.0.0.1', '::1'].includes(env.DB_HOST);

module.exports = {
  host: env.DB_HOST,
  port: Number(env.DB_PORT) || 3306,
  user: env.DB_USER,
  password: env.DB_PASSWORD,
  allowPublicKeyRetrieval: local,
  ...(env.DB_SSL === 'true' && { ssl: { rejectUnauthorized: true } }),
};
