const env = require('./env');
const mysql = require('mysql2/promise');

module.exports = mysql.createPool({
  ...require('./dbOptions'),
  database: env.DB_NAME,
  connectionLimit: 10,
  dateStrings: ['DATE'],
  charset: 'utf8mb4',
});
