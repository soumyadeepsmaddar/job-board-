const env = require('./config/env');
const express = require('express');
const cors = require('cors');
const multer = require('multer');
const { DIRS } = require('./middleware/upload');

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: env.CLIENT_URL || 'http://localhost:5173', exposedHeaders: ['Content-Disposition'] }));
app.use((req, res, next) => { res.set('X-Content-Type-Options', 'nosniff'); next(); });
app.use(express.json({ limit: '200kb' }));
app.use((req, res, next) => { req.body ??= {}; next(); });
// Only logos are public. Resumes are served by authenticated routes.
app.use('/uploads/logos', express.static(DIRS.logos));

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/jobs', require('./routes/jobs'));
app.use('/api/employer', require('./routes/employer'));
app.use('/api/candidate', require('./routes/candidate'));
app.use('/api/notifications', require('./routes/notifications'));

app.use((req, res) => res.status(404).json({ message: 'Not found.' }));

app.use((err, req, res, next) => {
  if (req.file) require('fs').rm(req.file.path, { force: true }, () => {});
  if (err instanceof multer.MulterError) {
    return res.status(422).json({ message: err.code === 'LIMIT_FILE_SIZE' ? 'That file is too large.' : 'Upload failed.' });
  }
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ message: status >= 500 ? 'Something went wrong on the server.' : err.message, errors: err.errors });
});

module.exports = app;
