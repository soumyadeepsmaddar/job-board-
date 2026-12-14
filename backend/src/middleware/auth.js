const jwt = require('jsonwebtoken');
const env = require('../config/env');
const pool = require('../config/db');
const { HttpError } = require('../utils/errors');

async function authenticate(req, res, next) {
  const [scheme, token] = (req.headers.authorization || '').split(' ');
  if (scheme !== 'Bearer' || !token) throw new HttpError(401, 'Please log in to continue.');
  let payload;
  try {
    payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  } catch {
    throw new HttpError(401, 'Your session has expired. Please log in again.');
  }
  const [[user]] = await pool.query('SELECT id,name,email,role,token_version FROM users WHERE id = ?', [payload.sub]);
  if (!user || user.token_version !== payload.ver) throw new HttpError(401, 'Your session has ended. Please log in again.');
  req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
}

const authorize = (role) => (req, res, next) => {
  if (req.user.role !== role) throw new HttpError(403, `Only ${role}s can do this.`);
  next();
};

module.exports = { authenticate, authorize };
