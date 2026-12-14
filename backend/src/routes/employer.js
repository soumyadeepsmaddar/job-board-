const router = require('express').Router();
const { body, query } = require('express-validator');
const pool = require('../config/db');
const mail = require('../utils/mailer');
const { HttpError } = require('../utils/errors');
const { validate, idParam } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { logoUpload, removeFile } = require('../middleware/upload');
const { sendResume } = require('../utils/files');
const { getSkills } = require('../utils/skills');

const STATUSES = ['Pending', 'Reviewed', 'Shortlisted', 'Rejected', 'Hired'];
router.use(authenticate, authorize('employer'));

const myCompany = async (userId) =>
  (await pool.query('SELECT * FROM companies WHERE user_id = ?', [userId]))[0][0];

router.get('/company', async (req, res) => res.json({ company: await myCompany(req.user.id) }));

router.put('/company', logoUpload, validate([
  body('name').isString().trim().isLength({ min: 2, max: 150 }).withMessage('Company name is required.'),
  body('description').optional().isString().isLength({ max: 5000 }).withMessage('Description is too long.'),
  body(['industry', 'location']).optional().isString().trim().isLength({ max: 100 }).withMessage('Keep this under 100 characters.'),
  body('website').optional({ values: 'falsy' }).trim().isURL({ protocols: ['http', 'https'], require_protocol: true })
    .isLength({ max: 255 }).withMessage('Website must start with http:// or https://'),
]), async (req, res) => {
  const old = await myCompany(req.user.id);
  const { name, description = '', industry = '', location = '', website = '' } = req.body;
  const data = { name, description, industry, location, website };
  if (req.file) data.logo_path = req.file.filename;
  await pool.query('UPDATE companies SET ? WHERE id = ?', [data, old.id]);
  if (req.file) removeFile('logos', old.logo_path);
  res.json({ company: await myCompany(req.user.id) });
});

const OWNED = `FROM applications a JOIN jobs j ON j.id = a.job_id
  JOIN companies c ON c.id = j.company_id WHERE c.user_id = ?`;

router.get('/stats', async (req, res) => {
  const [[jobs]] = await pool.query(
    `SELECT COUNT(*) total_jobs, COALESCE(SUM(j.status='active' AND j.deadline >= CURDATE()),0) active_jobs
     FROM jobs j JOIN companies c ON c.id = j.company_id WHERE c.user_id = ?`, [req.user.id]);
  const [[apps]] = await pool.query(
    `SELECT COALESCE(SUM(a.status <> 'Withdrawn'),0) applications, COALESCE(SUM(a.status='Shortlisted'),0) shortlisted ${OWNED}`,
    [req.user.id]);
  const [recent] = await pool.query(
    `SELECT a.id, a.full_name, a.status, a.applied_at, j.title ${OWNED} ORDER BY a.applied_at DESC, a.id DESC LIMIT 5`, [req.user.id]);
  res.json({
    totalJobs: jobs.total_jobs, activeJobs: Number(jobs.active_jobs),
    applications: Number(apps.applications), shortlisted: Number(apps.shortlisted), recent,
  });
});

router.get('/jobs', async (req, res) => {
  const [jobs] = await pool.query(
    `SELECT j.id, j.title, j.location, j.job_type, j.status, j.deadline, j.created_at, (j.deadline < CURDATE()) AS expired,
       (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status <> 'Withdrawn') AS applicants
     FROM jobs j JOIN companies c ON c.id = j.company_id WHERE c.user_id = ? ORDER BY j.created_at DESC, j.id DESC`,
    [req.user.id]);
  res.json({ jobs });
});

// Full record of one of this employer's own jobs, used by the edit form.
router.get('/jobs/:id', idParam(), async (req, res) => {
  const [[job]] = await pool.query(
    'SELECT j.* FROM jobs j JOIN companies c ON c.id = j.company_id WHERE j.id = ? AND c.user_id = ?',
    [req.params.id, req.user.id]);
  if (!job) throw new HttpError(404, 'Job not found.');
  job.skills = await getSkills(pool, 'job_skills', 'job_id', job.id);
  res.json({ job });
});

router.get('/applications', validate([
  query('jobId').optional({ values: 'falsy' }).isInt({ min: 1 }).withMessage('Invalid job.'),
  query('status').optional({ values: 'falsy' }).isIn([...STATUSES, 'Withdrawn']).withMessage('Unknown status.'),
  query('page').optional().isInt({ min: 1, max: 100000 }).withMessage('Invalid page.'),
]), async (req, res) => {
  const { jobId, status } = req.query;
  const page = Number(req.query.page) || 1;
  let filter = '';
  const args = [req.user.id];
  if (jobId) { filter += ' AND a.job_id = ?'; args.push(Number(jobId)); }
  if (status) { filter += ' AND a.status = ?'; args.push(status); }
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total ${OWNED}${filter}`, args);
  const [applications] = await pool.query(
    `SELECT a.id, a.full_name, a.email, a.status, a.applied_at, a.job_id, j.title ${OWNED}${filter}
     ORDER BY a.applied_at DESC, a.id DESC LIMIT 15 OFFSET ?`, [...args, (page - 1) * 15]);
  res.json({ applications, total, page, pages: Math.max(1, Math.ceil(total / 15)) });
});

async function ownApplication(req) {
  const [[app]] = await pool.query(
    `SELECT a.*, j.title ${OWNED} AND a.id = ?`, [req.user.id, req.params.id]);
  if (!app) throw new HttpError(404, 'Application not found.');
  return app;
}

router.get('/applications/:id', idParam(), async (req, res) => {
  const app = await ownApplication(req);
  const { resume_path, ...safe } = app;
  if (app.status === 'Withdrawn') {
    // A withdrawn candidate's details are no longer shared.
    return res.json({ application: { id: app.id, title: app.title, full_name: app.full_name, status: app.status, applied_at: app.applied_at }, profile: null });
  }
  const uid = app.candidate_id;
  const [[profile]] = await pool.query(
    'SELECT headline, location, summary, qualifications FROM candidate_profiles WHERE user_id = ?', [uid]);
  const [education] = await pool.query('SELECT * FROM education WHERE user_id = ? ORDER BY start_year DESC', [uid]);
  const [experience] = await pool.query('SELECT * FROM experience WHERE user_id = ? ORDER BY start_date DESC', [uid]);
  const skills = await getSkills(pool, 'candidate_skills', 'user_id', uid);
  res.json({ application: safe, profile: { ...profile, education, experience, skills } });
});

router.get('/applications/:id/resume', idParam(), async (req, res) => {
  const app = await ownApplication(req);
  if (app.status === 'Withdrawn') throw new HttpError(403, 'The candidate withdrew this application.');
  sendResume(res, app.resume_path, app.resume_name);
});

router.patch('/applications/:id/status', idParam(), validate([
  body('status').isIn(STATUSES).withMessage(`Status must be one of: ${STATUSES.join(', ')}.`),
]), async (req, res) => {
  const app = await ownApplication(req);
  const { status } = req.body;
  if (app.status === 'Withdrawn') throw new HttpError(409, 'The candidate withdrew this application.');
  if (app.status !== status) {
    // The WHERE clause stops a change if the candidate withdrew a moment ago.
    const [r] = await pool.query("UPDATE applications SET status = ? WHERE id = ? AND status <> 'Withdrawn'", [status, app.id]);
    if (!r.affectedRows) throw new HttpError(409, 'The candidate withdrew this application.');
    await pool.query('INSERT INTO notifications (user_id,message,link) VALUES (?,?,?)',
      [app.candidate_id, `Your application for ${app.title} is now "${status}".`, '/candidate/applications']);
    mail.statusChanged(app.email, app.full_name, app.title, status);
  }
  res.json({ status });
});

module.exports = router;
