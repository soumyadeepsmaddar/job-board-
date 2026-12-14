// Demo data. All companies and people are fictional. Run after db:setup.
const bcrypt = require('bcryptjs');
const pool = require('../src/config/db');
const { setSkills } = require('../src/utils/skills');

const PASSWORD = 'Password123';
const companies = [
  ['Priya Nair', 'employer@demo.test', 'Lumen Ledger', 'Fintech', 'Bengaluru', 'Bookkeeping software for small businesses.'],
  ['Arjun Mehta', 'employer2@demo.test', 'Kite Health', 'Healthcare', 'Pune', 'Appointment and records tools for neighbourhood clinics.'],
  ['Sara Thomas', 'employer3@demo.test', 'Monsoon Studio', 'Design services', 'Remote', 'A small product design studio.'],
];
// company, category, title, location, type, level, min, max, featured, skills
const jobs = [
  [0, 'Engineering', 'Frontend Developer', 'Bengaluru', 'Full-time', 'Mid', 900000, 1500000, 1, ['React', 'JavaScript', 'CSS']],
  [0, 'Engineering', 'Backend Engineer', 'Bengaluru', 'Full-time', 'Senior', 1800000, 2800000, 1, ['Node.js', 'MySQL', 'REST APIs']],
  [0, 'Finance', 'Accounts Associate', 'Bengaluru', 'Full-time', 'Entry', 400000, 600000, 0, ['Tally', 'Excel']],
  [0, 'Customer Support', 'Support Specialist', 'Remote', 'Part-time', 'Entry', 300000, 450000, 0, ['Communication']],
  [1, 'Data', 'Data Analyst', 'Pune', 'Full-time', 'Mid', 800000, 1300000, 1, ['SQL', 'Python', 'Excel']],
  [1, 'Product', 'Product Manager', 'Pune', 'Full-time', 'Lead', 2500000, 3800000, 1, ['Roadmapping', 'User Research']],
  [1, 'Operations', 'Clinic Onboarding Coordinator', 'Mumbai', 'Contract', 'Mid', 600000, 850000, 0, ['Operations', 'Communication']],
  [1, 'Engineering', 'QA Intern', 'Pune', 'Internship', 'Entry', 180000, 240000, 0, ['Testing']],
  [2, 'Design', 'Product Designer', 'Remote', 'Full-time', 'Mid', 1000000, 1600000, 1, ['Figma', 'Prototyping']],
  [2, 'Design', 'Design Intern', 'Remote', 'Internship', 'Entry', 200000, 300000, 0, ['Figma']],
  [2, 'Marketing', 'Content Marketer', 'Hyderabad', 'Contract', 'Mid', 700000, 950000, 0, ['SEO', 'Writing']],
  [2, 'Sales', 'Business Development Lead', 'Delhi', 'Full-time', 'Senior', 1500000, 2200000, 0, ['B2B Sales']],
];

(async () => {
  const [[{ n }]] = await pool.query('SELECT COUNT(*) n FROM users');
  if (n) throw new Error('Database already has users. Run "npm run db:setup" first for a clean seed.');
  const hash = await bcrypt.hash(PASSWORD, 12);
  const companyIds = [];
  for (const [person, email, name, industry, location, description] of companies) {
    const [u] = await pool.query('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)', [person, email, hash, 'employer']);
    const [c] = await pool.query('INSERT INTO companies (user_id,name,industry,location,description) VALUES (?,?,?,?,?)', [u.insertId, name, industry, location, description]);
    companyIds.push(c.insertId);
  }
  const [cats] = await pool.query('SELECT id,name FROM categories');
  const catId = Object.fromEntries(cats.map((c) => [c.name, c.id]));
  for (const [i, [co, cat, title, location, type, level, min, max, featured, skills]] of jobs.entries()) {
    const [r] = await pool.query(
      `INSERT INTO jobs (company_id,category_id,title,description,responsibilities,qualifications,location,job_type,
        experience_level,salary_min,salary_max,deadline,is_featured,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,DATE_ADD(CURDATE(), INTERVAL 45 DAY),?,DATE_SUB(NOW(), INTERVAL ? DAY))`,
      [companyIds[co], catId[cat], title,
        `${companies[co][2]} is hiring a ${title}. You will join a small team and own your work from the first month.`,
        'Plan and deliver your work each week\nWork closely with teammates\nWrite down what you learn',
        'Relevant study or practical experience\nClear written communication',
        location, type, level, min, max, featured, i]);
    await setSkills(pool, 'job_skills', 'job_id', r.insertId, skills);
  }
  const [cand] = await pool.query('INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)', ['Rohan Das', 'candidate@demo.test', hash, 'candidate']);
  await pool.query('INSERT INTO candidate_profiles (user_id,headline,location,phone) VALUES (?,?,?,?)', [cand.insertId, 'Frontend developer', 'Kolkata', '+91 90000 00000']);
  await setSkills(pool, 'candidate_skills', 'user_id', cand.insertId, ['React', 'JavaScript']);
  console.log(`Seeded. Log in with employer@demo.test or candidate@demo.test, password ${PASSWORD}`);
  await pool.end();
})().catch(async (err) => { console.error(err.message); await pool.end(); process.exit(1); });
