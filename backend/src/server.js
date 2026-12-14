const app = require('./app');
const env = require('./config/env');
const pool = require('./config/db');

const port = Number(env.PORT) || 5000;
pool.query('SELECT 1')
  .then(() => app.listen(port, () => console.log(`API running on http://localhost:${port}`)))
  .catch((err) => { console.error(`Cannot connect to MySQL: ${err.message}`); process.exit(1); });
