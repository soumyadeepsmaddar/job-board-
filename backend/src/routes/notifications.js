const router = require('express').Router();
const pool = require('../config/db');
const { authenticate } = require('../middleware/auth');

router.use(authenticate);

router.get('/', async (req, res) => {
  const [items] = await pool.query(
    'SELECT id, message, link, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 50', [req.user.id]);
  const [[{ unread }]] = await pool.query('SELECT COUNT(*) unread FROM notifications WHERE user_id = ? AND is_read = FALSE', [req.user.id]);
  res.json({ notifications: items, unread });
});

router.patch('/read-all', async (req, res) => {
  await pool.query('UPDATE notifications SET is_read = TRUE WHERE user_id = ?', [req.user.id]);
  res.status(204).end();
});

module.exports = router;
