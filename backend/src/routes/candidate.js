const router = require('express').Router();
const { body } = require('express-validator');
const pool = require('../config/db');
const mail = require('../utils/mailer');
const { HttpError } = require('../utils/errors');
const { validate, idParam } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { resumeUpload, removeFile } = require('../middleware/upload');
const { removeResumeIfUnused, sendResume } = require('../utils/files');
const { setSkills, getSkills } = require('../utils/skills');

router.use(authenticate, authorize('candidate'));
const WITHDRAWABLE = ['Pending', 'Reviewed'];
const phoneRule = (chain) => chain.matches(/^\+?[0-9 ()-]{7,20}$/).withMessage('Enter a valid phone number.');

async function loadProfile(user) {
  const [[profile]] = await pool.query('SELECT * FROM candidate_profiles WHERE user_id = ?', [user.id]);
  const [education] = await pool.query('SELECT * FROM education WHERE user_id = ? ORDER BY start_year DESC', [user.id]);
  const [experience] = await pool.query('SELECT * FROM experience WHERE user_id = ? ORDER BY start_date DESC', [user.id]);
  const skills = await getSkills(pool, 'candidate_skills', 'user_id', user.id);
  const { resume_path, user_id, ...safe } = profile;
  return { ...safe, name: user.name, email: user.email, hasResume: Boolean(resume_path), education, experience, skills };
}

router.get('/profile', async (req, res) => res.json({ profile: await loadProfile(req.user) }));

router.put('/profile', validate([
  body('name').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2 to 100 characters.'),
  phoneRule(body('phone').optional({ values: 'falsy' }).trim()),
  body(['headline', 'location']).optional().isString().trim().isLength({ max: 120 }).withMessage('Keep this under 120 characters.'),
  body(['summary', 'qualifications']).optional().isString().isLength({ max: 5000 }).withMessage('This text is too long.'),
  body('skills').optional().isArray({ max: 40 }).withMessage('Up to 40 skills.'),
  body('skills.*').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Each skill must be 1 to 60 characters.'),
]), async (req, res) => {
  const { name, phone = '', headline = '', location = '', summary = '', qualifications = '', skills } = req.body;
  await pool.query('UPDATE users SET name = ? WHERE id = ?', [name, req.user.id]);
  await pool.query('UPDATE candidate_profiles SET ? WHERE user_id = ?',
    [{ phone, headline, location, summary, qualifications }, req.user.id]);
  if (skills) await setSkills(pool, 'candidate_skills', 'user_id', req.user.id, skills);
  res.json({ profile: await loadProfile({ ...req.user, name }) });
});

// Education and experience share the same create / update / delete behaviour.
const thisYear = new Date().getFullYear();
function section(table, rules, fields) {
  const pick = (b) => Object.fromEntries(fields.map((f) => [f, b[f] || null]));
  router.post(`/${table}`, validate(rules), async (req, res) => {
    const [r] = await pool.query(`INSERT INTO ${table} SET ?`, [{ ...pick(req.body), user_id: req.user.id }]);
    res.status(201).json({ id: r.insertId });
  });
  router.put(`/${table}/:id`, idParam(), validate(rules), async (req, res) => {
    const [r] = await pool.query(`UPDATE ${table} SET ? WHERE id = ? AND user_id = ?`, [pick(req.body), req.params.id, req.user.id]);
    if (!r.affectedRows) throw new HttpError(404, 'Entry not found.');
    res.json({ id: Number(req.params.id) });
  });
  router.delete(`/${table}/:id`, idParam(), async (req, res) => {
    const [r] = await pool.query(`DELETE FROM ${table} WHERE id = ? AND user_id = ?`, [req.params.id, req.user.id]);
    if (!r.affectedRows) throw new HttpError(404, 'Entry not found.');
    res.status(204).end();
  });
}

section('education', [
  body('institution').isString().trim().isLength({ min: 2, max: 150 }).withMessage('Institution is required.'),
  body('degree').isString().trim().isLength({ min: 2, max: 150 }).withMessage('Degree is required.'),
  body('start_year').isInt({ min: 1950, max: thisYear + 1 }).withMessage('Enter a valid start year.'),
  body('end_year').optional({ values: 'falsy' }).isInt({ min: 1950, max: thisYear + 10 })
    .custom((v, { req }) => Number(v) >= Number(req.body.start_year)).withMessage('End year must not be before the start year.'),
], ['institution', 'degree', 'start_year', 'end_year']);

section('experience', [
  body('company').isString().trim().isLength({ min: 2, max: 150 }).withMessage('Company is required.'),
  body('title').isString().trim().isLength({ min: 2, max: 150 }).withMessage('Job title is required.'),
  body('start_date').isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage('Enter a start date.'),
  body('end_date').optional({ values: 'falsy' }).isDate({ format: 'YYYY-MM-DD', strictMode: true })
    .custom((v, { req }) => v >= req.body.start_date).withMessage('End date must not be before the start date.'),
  body('description').optional().isString().isLength({ max: 3000 }).withMessage('Description is too long.'),
], ['company', 'title', 'start_date', 'end_date', 'description']);

const resumeOf = async (userId) =>
  (await pool.query('SELECT resume_path, resume_name FROM candidate_profiles WHERE user_id = ?', [userId]))[0][0];

router.post('/resume', resumeUpload, async (req, res) => {
  if (!req.file) throw new HttpError(422, 'Choose a resume file.');
  const old = await resumeOf(req.user.id);
  await pool.query('UPDATE candidate_profiles SET resume_path = ?, resume_name = ? WHERE user_id = ?',
    [req.file.filename, req.file.originalname, req.user.id]);
  await removeResumeIfUnused(old.resume_path);
  res.json({ resume_name: req.file.originalname });
});

router.get('/resume', async (req, res) => {
  const r = await resumeOf(req.user.id);
  sendResume(res, r.resume_path, r.resume_name);
});

router.delete('/resume', async (req, res) => {
  const old = await resumeOf(req.user.id);
  await pool.query('UPDATE candidate_profiles SET resume_path = NULL, resume_name = NULL WHERE user_id = ?', [req.user.id]);
  await removeResumeIfUnused(old.resume_path);
  res.status(204).end();
});

router.get('/applications', async (req, res) => {
  const [applications] = await pool.query(
    `SELECT a.id, a.job_id, a.status, a.applied_at, a.updated_at, a.resume_name, j.title, j.location, c.name AS company
     FROM applications a JOIN jobs j ON j.id = a.job_id JOIN companies c ON c.id = j.company_id
     WHERE a.candidate_id = ? ORDER BY a.applied_at DESC, a.id DESC`, [req.user.id]);
  res.json({ applications: applications.map((a) => ({ ...a, canWithdraw: WITHDRAWABLE.includes(a.status) })) });
});

router.get('/applications/check/:jobId', idParam('jobId'), async (req, res) => {
  const [[row]] = await pool.query('SELECT status FROM applications WHERE job_id = ? AND candidate_id = ?',
    [req.params.jobId, req.user.id]);
  res.json({ applied: Boolean(row), status: row?.status || null });
});

router.post('/applications/:jobId', idParam('jobId'), resumeUpload, validate([
  body('full_name').isString().trim().isLength({ min: 2, max: 100 }).withMessage('Enter your full name.'),
  body('email').trim().isEmail().withMessage('Enter a valid email address.'),
  phoneRule(body('phone').trim()),
  body('cover_letter').isString().trim().isLength({ min: 30, max: 5000 }).withMessage('Cover letter must be 30 to 5000 characters.'),
]), async (req, res) => {
  // Any failure from here must not leave the uploaded file behind.
  try {
    const [[job]] = await pool.query(
      `SELECT j.id, j.title, c.name AS company, u.id AS owner_id, u.email AS owner_email
       FROM jobs j JOIN companies c ON c.id = j.company_id JOIN users u ON u.id = c.user_id
       WHERE j.id = ? AND j.status = 'active' AND j.deadline >= CURDATE()`, [req.params.jobId]);
    if (!job) throw new HttpError(409, 'This job is no longer accepting applications.');

    const saved = await resumeOf(req.user.id);
    const resumePath = req.file?.filename || saved.resume_path;
    const resumeName = req.file?.originalname || saved.resume_name;
    if (!resumePath) throw new HttpError(422, 'Upload a resume to apply.');

    const { full_name, email, phone, cover_letter } = req.body;
    let id;
    try {
      const [r] = await pool.query('INSERT INTO applications SET ?',
        [{ job_id: job.id, candidate_id: req.user.id, full_name, email, phone, cover_letter, resume_path: resumePath, resume_name: resumeName }]);
      id = r.insertId;
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'You have already applied for this job.');
      throw err;
    }
    // First upload also becomes the profile resume.
    if (req.file && !saved.resume_path) {
      await pool.query('UPDATE candidate_profiles SET resume_path = ?, resume_name = ? WHERE user_id = ?', [resumePath, resumeName, req.user.id]);
    }
    await pool.query('INSERT INTO notifications (user_id,message,link) VALUES (?,?,?)',
      [job.owner_id, `${full_name} applied for ${job.title}.`, `/employer/applications/${id}`]);
    mail.applicationReceived(req.user.email, full_name, job.title, job.company);
    mail.newApplicant(job.owner_email, full_name, job.title, id);
    res.status(201).json({ id, message: 'Application sent.' });
  } catch (err) {
    if (req.file) removeFile('resumes', req.file.filename);
    throw err;
  }
});

router.patch('/applications/:id/withdraw', idParam(), async (req, res) => {
  const [r] = await pool.query(
    "UPDATE applications SET status = 'Withdrawn' WHERE id = ? AND candidate_id = ? AND status IN (?)",
    [req.params.id, req.user.id, WITHDRAWABLE]);
  if (!r.affectedRows) throw new HttpError(409, 'This application can no longer be withdrawn.');
  const [[row]] = await pool.query(
    `SELECT a.full_name, j.title, c.user_id FROM applications a JOIN jobs j ON j.id = a.job_id
     JOIN companies c ON c.id = j.company_id WHERE a.id = ?`, [req.params.id]);
  await pool.query('INSERT INTO notifications (user_id,message,link) VALUES (?,?,?)',
    [row.user_id, `${row.full_name} withdrew from ${row.title}.`, '/employer/applications']);
  res.json({ status: 'Withdrawn' });
});

module.exports = router;
