const path = require('path');
const fs = require('fs');
const pool = require('../config/db');
const { DIRS, removeFile } = require('../middleware/upload');
const { HttpError } = require('./errors');

// A resume file is shared by the profile and by applications; delete it only when nothing points to it.
async function removeResumeIfUnused(name) {
  if (!name) return;
  const [[{ n }]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM applications WHERE resume_path = ?) +
            (SELECT COUNT(*) FROM candidate_profiles WHERE resume_path = ?) AS n`, [name, name]);
  if (!Number(n)) removeFile('resumes', name);
}

function sendResume(res, stored, original) {
  const file = path.join(DIRS.resumes, path.basename(stored || ''));
  if (!stored || !fs.existsSync(file)) throw new HttpError(404, 'Resume file not found.');
  res.set('Cache-Control', 'private, no-store');
  res.download(file, original);
}

module.exports = { removeResumeIfUnused, sendResume };
