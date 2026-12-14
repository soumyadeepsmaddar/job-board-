const env = require('../src/config/env');
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');

(async () => {
  const { DB_NAME } = env;
  if (!/^\w+$/.test(DB_NAME || '')) throw new Error('Set DB_NAME in .env (letters, digits, underscore).');
  const conn = await mysql.createConnection({ ...require('../src/config/dbOptions'), multipleStatements: true });
  await conn.query(`CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4`);
  await conn.query(`USE \`${DB_NAME}\``);
  await conn.query(fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8'));
  await conn.end();
  console.log(`Schema created in "${DB_NAME}". Any earlier data in these tables was removed.`);
})().catch((err) => { console.error(err.message); process.exit(1); });
