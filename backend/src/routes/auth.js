const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { body } = require('express-validator');
const env = require('../config/env');
const pool = require('../config/db');
const mail = require('../utils/mailer');
const { HttpError } = require('../utils/errors');
const { validate } = require('../middleware/validate');
const { authenticate } = require('../middleware/auth');

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: env.NODE_ENV === 'test' ? 1000 : 30,
  message: { message: 'Too many attempts. Try again in a few minutes.' },
});

const sign = (user) => jwt.sign({ sub: String(user.id), ver: user.token_version || 0 }, env.JWT_SECRET,
  { algorithm: 'HS256', expiresIn: env.JWT_EXPIRES_IN || '1d' });
const publicUser = ({ id, name, email, role }) => ({ id, name, email, role });
const email = body('email').trim().isEmail().withMessage('Enter a valid email address.').bail().toLowerCase();

router.post('/register', limiter, validate([
  body('name').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2 to 100 characters.'),
  email,
  body('password').isString().isLength({ min: 8, max: 72 }).withMessage('Password must be 8 to 72 characters.')
    .matches(/[A-Za-z]/).withMessage('Password needs at least one letter.')
    .matches(/\d/).withMessage('Password needs at least one number.'),
  body('role').isIn(['employer', 'candidate']).withMessage('Choose employer or candidate.'),
  body('companyName').if(body('role').equals('employer')).isString().trim().isLength({ min: 2, max: 150 })
    .withMessage('Company name is required.'),
]), async (req, res) => {
  const { name, password, role, companyName } = req.body;
  const hash = await bcrypt.hash(password, 12);
  const conn = await pool.getConnection();
  let id;
  try {
    await conn.beginTransaction();
    const [r] = await conn.query('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)',
      [name, req.body.email, hash, role]);
    id = r.insertId;
    if (role === 'employer') await conn.query('INSERT INTO companies (user_id,name) VALUES (?,?)', [id, companyName]);
    else await conn.query('INSERT INTO candidate_profiles (user_id) VALUES (?)', [id]);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'An account with this email already exists.');
    throw err;
  } finally {
    conn.release();
  }
  const user = { id, name, email: req.body.email, role };
  mail.welcome(user);
  res.status(201).json({ token: sign(user), user });
});

router.post('/login', limiter, validate([
  email,
  body('password').isString().notEmpty().withMessage('Enter your password.'),
]), async (req, res) => {
  const [[user]] = await pool.query('SELECT * FROM users WHERE email = ?', [req.body.email]);
  // Same message for unknown email and wrong password.
  if (!user || !(await bcrypt.compare(req.body.password, user.password_hash))) {
    throw new HttpError(401, 'Email or password is incorrect.');
  }
  res.json({ token: sign(user), user: publicUser(user) });
});

router.get('/me', authenticate, (req, res) => res.json({ user: req.user }));

// Invalidates every token issued to this user.
router.post('/logout', authenticate, async (req, res) => {
  await pool.query('UPDATE users SET token_version = token_version + 1 WHERE id = ?', [req.user.id]);
  res.status(204).end();
});

module.exports = router;
