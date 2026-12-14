// Public job browsing, plus create/update/delete for the owning employer.
const router = require('express').Router();
const { body, query } = require('express-validator');
const pool = require('../config/db');
const { HttpError } = require('../utils/errors');
const { validate, idParam } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const { setSkills, getSkills } = require('../utils/skills');
const { removeResumeIfUnused } = require('../utils/files');

const TYPES = ['Full-time', 'Part-time', 'Internship', 'Contract'];
const LEVELS = ['Entry', 'Mid', 'Senior', 'Lead'];
const OPEN = "j.status = 'active' AND j.deadline >= CURDATE()";
const FROM = 'FROM jobs j JOIN companies c ON c.id = j.company_id JOIN categories g ON g.id = j.category_id';
const CARD = `j.id, j.title, j.location, j.job_type, j.experience_level, j.salary_min, j.salary_max,
  j.deadline, j.created_at, j.is_featured, j.category_id, g.name AS category, c.name AS company, c.logo_path`;
const like = (s) => `%${s.replace(/[\\%_]/g, '\\$&')}%`;

router.get('/', validate([
  query(['q', 'location']).optional().isString().isLength({ max: 100 }).withMessage('Search text is too long.'),
  query('type').optional({ values: 'falsy' }).isIn(TYPES).withMessage('Unknown job type.'),
  query('experience').optional({ values: 'falsy' }).isIn(LEVELS).withMessage('Unknown experience level.'),
  query(['category', 'minSalary', 'maxSalary']).optional({ values: 'falsy' }).isInt({ min: 0, max: 4294967295 }).withMessage('Filter values must be positive whole numbers.'),
  query('sort').optional().isIn(['latest', 'oldest']).withMessage('Sort must be latest or oldest.'),
  query('page').optional().isInt({ min: 1, max: 100000 }).withMessage('Invalid page.'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be 1 to 50.'),
]), async (req, res) => {
  const { q, location, type, experience, category, minSalary, maxSalary, sort, featured } = req.query;
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 9;
  const where = [OPEN];
  const args = [];
  // Every word must match somewhere: title, company, description or a skill.
  for (const word of (q || '').trim().split(/\s+/).filter(Boolean).slice(0, 6)) {
    where.push(`(j.title LIKE ? OR c.name LIKE ? OR j.description LIKE ? OR j.responsibilities LIKE ? OR j.qualifications LIKE ?
      OR EXISTS (SELECT 1 FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = j.id AND s.name LIKE ?))`);
    args.push(...Array(6).fill(like(word)));
  }
  if (location?.trim()) { where.push('j.location LIKE ?'); args.push(like(location.trim())); }
  if (type) { where.push('j.job_type = ?'); args.push(type); }
  if (experience) { where.push('j.experience_level = ?'); args.push(experience); }
  if (category) { where.push('j.category_id = ?'); args.push(Number(category)); }
  // Salary filter keeps jobs whose range overlaps the requested range.
  if (minSalary) { where.push('j.salary_max >= ?'); args.push(Number(minSalary)); }
  if (maxSalary) { where.push('j.salary_min <= ?'); args.push(Number(maxSalary)); }

  const clause = `WHERE ${where.join(' AND ')}`;
  const dir = sort === 'oldest' ? 'ASC' : 'DESC';
  const [[{ total }]] = await pool.query(`SELECT COUNT(*) total ${FROM} ${clause}`, args);
  const [jobs] = await pool.query(
    `SELECT ${CARD} ${FROM} ${clause} ORDER BY ${featured === 'true' ? 'j.is_featured DESC, ' : ''}j.created_at ${dir}, j.id ${dir} LIMIT ? OFFSET ?`,
    [...args, limit, (page - 1) * limit]);
  res.json({ jobs, total, page, pages: Math.max(1, Math.ceil(total / limit)) });
});

router.get('/meta', async (req, res) => {
  const [categories] = await pool.query(
    `SELECT g.id, g.name, COUNT(j.id) AS open_jobs FROM categories g
     LEFT JOIN jobs j ON j.category_id = g.id AND ${OPEN} GROUP BY g.id ORDER BY open_jobs DESC, g.name`);
  const [locations] = await pool.query(`SELECT DISTINCT j.location FROM jobs j WHERE ${OPEN} ORDER BY j.location`);
  res.json({ categories, locations: locations.map((l) => l.location), types: TYPES, levels: LEVELS });
});

router.get('/:id', idParam(), async (req, res) => {
  const [[job]] = await pool.query(
    `SELECT ${CARD}, j.description, j.responsibilities, j.qualifications, j.status, (${OPEN}) AS is_open,
       c.description AS company_description, c.website, c.industry, c.location AS company_location ${FROM} WHERE j.id = ?`,
    [req.params.id]);
  if (!job) throw new HttpError(404, 'This job does not exist or was removed.');
  job.skills = await getSkills(pool, 'job_skills', 'job_id', job.id);
  res.json({ job });
});

const jobRules = [
  body('title').isString().trim().isLength({ min: 3, max: 150 }).withMessage('Title must be 3 to 150 characters.'),
  body('category_id').isInt({ min: 1 }).withMessage('Choose a category.'),
  body('description').isString().trim().isLength({ min: 20, max: 10000 }).withMessage('Description needs at least 20 characters.'),
  body('responsibilities').isString().trim().isLength({ min: 5, max: 10000 }).withMessage('Add the responsibilities.'),
  body('qualifications').isString().trim().isLength({ min: 5, max: 10000 }).withMessage('Add the qualifications.'),
  body('location').isString().trim().isLength({ min: 2, max: 120 }).withMessage('Add a location.'),
  body('job_type').isIn(TYPES).withMessage('Choose a job type.'),
  body('experience_level').isIn(LEVELS).withMessage('Choose an experience level.'),
  body('salary_min').isInt({ min: 0, max: 1000000000 }).withMessage('Enter a minimum salary.'),
  body('salary_max').isInt({ min: 0, max: 1000000000 }).withMessage('Enter a maximum salary.')
    .custom((max, { req }) => Number(max) >= Number(req.body.salary_min)).withMessage('Maximum salary must not be below the minimum.'),
  body('deadline').isDate({ format: 'YYYY-MM-DD', strictMode: true }).withMessage('Choose an application deadline.')
    .custom((d, { req }) => req.body.status === 'closed' || d >= new Date().toLocaleDateString('en-CA'))
    .withMessage('The deadline cannot be in the past for an active job.'),
  body('status').optional().isIn(['active', 'closed']).withMessage('Status must be active or closed.'),
  body('skills').isArray({ min: 1, max: 20 }).withMessage('Add 1 to 20 skills.'),
  body('skills.*').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Each skill must be 1 to 60 characters.'),
];
const FIELDS = ['title', 'category_id', 'description', 'responsibilities', 'qualifications', 'location',
  'job_type', 'experience_level', 'salary_min', 'salary_max', 'deadline', 'status'];

async function saveJob(req, jobId) {
  const data = Object.fromEntries(FIELDS.filter((f) => req.body[f] !== undefined).map((f) => [f, req.body[f]]));
  const [[category]] = await pool.query('SELECT id FROM categories WHERE id = ?', [data.category_id]);
  if (!category) throw new HttpError(422, 'Choose a category.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    if (jobId) {
      await conn.query('UPDATE jobs SET ? WHERE id = ?', [data, jobId]);
    } else {
      const [[company]] = await conn.query('SELECT id FROM companies WHERE user_id = ?', [req.user.id]);
      const [r] = await conn.query('INSERT INTO jobs SET ?', [{ ...data, company_id: company.id }]);
      jobId = r.insertId;
    }
    await setSkills(conn, 'job_skills', 'job_id', jobId, req.body.skills);
    await conn.commit();
    return jobId;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// 404 (not 403) so one employer cannot probe another's job ids.
async function ownJob(req) {
  const [[job]] = await pool.query(
    'SELECT j.id FROM jobs j JOIN companies c ON c.id = j.company_id WHERE j.id = ? AND c.user_id = ?',
    [req.params.id, req.user.id]);
  if (!job) throw new HttpError(404, 'Job not found.');
  return job.id;
}

const employer = [authenticate, authorize('employer')];

router.post('/', employer, validate(jobRules), async (req, res) => {
  res.status(201).json({ id: await saveJob(req) });
});

router.put('/:id', employer, idParam(), validate(jobRules), async (req, res) => {
  res.json({ id: await saveJob(req, await ownJob(req)) });
});

router.delete('/:id', employer, idParam(), async (req, res) => {
  const id = await ownJob(req);
  const [files] = await pool.query('SELECT resume_path FROM applications WHERE job_id = ?', [id]);
  await pool.query('DELETE FROM jobs WHERE id = ?', [id]);
  for (const f of files) await removeResumeIfUnused(f.resume_path);
  res.status(204).end();
});

module.exports = router;
