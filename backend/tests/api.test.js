// End-to-end API tests. They write to the database in .env, so point it at a throwaway one.
// Run: npm run db:setup && npm run db:seed && npm test
process.env.NODE_ENV = 'test';
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const app = require('../src/app');
const pool = require('../src/config/db');

let server, base;
before(() => new Promise((ok) => { server = app.listen(0, () => { base = `http://localhost:${server.address().port}/api`; ok(); }); }));
after(async () => { server.close(); await pool.end(); });

async function call(method, path, { token, json, form } = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(json && { 'Content-Type': 'application/json' }) },
    body: json ? JSON.stringify(json) : form,
  });
  const type = res.headers.get('content-type') || '';
  return { status: res.status, body: type.includes('json') ? await res.json() : await res.text() };
}
const stamp = Date.now();
const register = (role, n) => call('POST', '/auth/register', {
  json: { name: `Test ${n}`, email: `${n}-${stamp}@test.dev`, password: 'Passw0rd!', role, companyName: `Test Co ${n}` } });
const applyForm = (extra = {}, file = ['%PDF-1.4 test', 'cv.pdf']) => {
  const f = new FormData();
  Object.entries({ full_name: 'Test Cand', email: 'c@test.dev', phone: '+91 9000000000',
    cover_letter: 'I would like to apply because this role matches my experience well.', ...extra })
    .forEach(([k, v]) => f.append(k, v));
  if (file) f.append('resume', new Blob([file[0]]), file[1]);
  return f;
};

let emp, emp2, cand, cand2, jobId, appId;
const job = {
  title: 'Test Engineer 100%_', category_id: 1, description: 'A job created by the automated test suite.',
  responsibilities: 'Test things', qualifications: 'Curiosity', location: 'Kolkata', job_type: 'Full-time',
  experience_level: 'Mid', salary_min: 500000, salary_max: 700000, deadline: '2099-01-01', skills: ['Zzskill', 'zzskill', 'SQL'],
};

test('registration, login and input validation', async () => {
  const a = await register('employer', 'emp'); assert.equal(a.status, 201); emp = a.body.token;
  emp2 = (await register('employer', 'emp2')).body.token;
  cand = (await register('candidate', 'cand')).body.token;
  cand2 = (await register('candidate', 'cand2')).body.token;
  assert.equal((await register('candidate', 'cand')).status, 409);
  assert.equal((await call('POST', '/auth/register', { json: { name: 'x', email: 'no', password: '1', role: 'admin' } })).status, 422);
  assert.equal((await call('POST', '/auth/login', { json: { email: `cand-${stamp}@test.dev`, password: 'wrong' } })).status, 401);
  assert.equal((await call('POST', '/auth/login', { json: { email: `cand-${stamp}@test.dev`, password: 'Passw0rd!' } })).status, 200);
});

test('roles are enforced', async () => {
  assert.equal((await call('GET', '/employer/stats')).status, 401);
  assert.equal((await call('GET', '/employer/stats', { token: cand })).status, 403);
  assert.equal((await call('GET', '/candidate/profile', { token: emp })).status, 403);
  assert.equal((await call('POST', '/jobs', { token: cand, json: job })).status, 403);
  assert.equal((await call('GET', '/employer/stats', { token: 'junk' })).status, 401);
});

test('job create, ownership, search and filters', async () => {
  assert.equal((await call('POST', '/jobs', { token: emp, json: { ...job, salary_max: 1 } })).status, 422);
  assert.equal((await call('POST', '/jobs', { token: emp, json: { ...job, deadline: '2000-01-01' } })).status, 422);
  const c = await call('POST', '/jobs', { token: emp, json: job }); assert.equal(c.status, 201, JSON.stringify(c.body)); jobId = c.body.id;
  assert.equal((await call('PUT', `/jobs/${jobId}`, { token: emp2, json: job })).status, 404);
  assert.equal((await call('DELETE', `/jobs/${jobId}`, { token: emp2 })).status, 404);
  assert.equal((await call('PUT', `/jobs/${jobId}`, { token: emp, json: { ...job, location: 'Kochi' } })).status, 200);
  const find = async (qs) => (await call('GET', `/jobs?limit=50&${qs}`)).body.jobs.map((j) => j.id);
  for (const qs of ['q=Zzskill', 'q=100%25_', 'q=Test%20Co%20emp', 'location=Kochi&type=Full-time&experience=Mid&category=1',
    'minSalary=600000&maxSalary=650000&location=Kochi']) assert.ok((await find(qs)).includes(jobId), qs);
  for (const qs of ['minSalary=800000&location=Kochi', 'maxSalary=400000&location=Kochi', 'type=Contract&location=Kochi']) {
    assert.ok(!(await find(qs)).includes(jobId), qs);
  }
  assert.equal((await call('GET', "/jobs?q=' OR 1=1 --")).body.total, 0);
  assert.equal((await call('GET', '/jobs?type=Bogus')).status, 422);
  assert.equal((await call('GET', '/jobs?q=a&q=b')).status, 422);
  const p1 = (await call('GET', '/jobs?limit=5&sort=oldest')).body, p2 = (await call('GET', '/jobs?limit=5&page=2&sort=oldest')).body;
  assert.ok(p1.pages > 1 && !p1.jobs.some((a) => p2.jobs.some((b) => a.id === b.id)));
  assert.equal((await call('GET', `/jobs/${jobId}`)).body.job.skills.length, 2);
});

test('applying: validation, file checks and no duplicates', async () => {
  const url = `/candidate/applications/${jobId}`;
  assert.equal((await call('POST', url, { token: cand, form: applyForm({}, null) })).status, 422);
  assert.equal((await call('POST', url, { token: cand, form: applyForm({}, ['MZ fake', 'cv.pdf']) })).status, 422);
  assert.equal((await call('POST', url, { token: cand, form: applyForm({}, ['hi', 'cv.exe']) })).status, 422);
  assert.equal((await call('POST', url, { token: cand, form: applyForm({}, ['%PDF' + 'x'.repeat(6 * 1024 * 1024), 'cv.pdf']) })).status, 422);
  assert.equal((await call('POST', url, { token: cand, form: applyForm({ cover_letter: 'short' }) })).status, 422);
  const a = await call('POST', url, { token: cand, form: applyForm() }); assert.equal(a.status, 201, JSON.stringify(a.body)); appId = a.body.id;
  assert.equal((await call('POST', url, { token: cand, form: applyForm() })).status, 409);
  assert.equal((await call('GET', `/candidate/applications/check/${jobId}`, { token: cand })).body.applied, true);
  assert.ok((await call('GET', '/notifications', { token: emp })).body.unread >= 1);
});

test('only the owning employer sees the application and resume', async () => {
  assert.equal((await call('GET', `/employer/applications/${appId}`, { token: emp2 })).status, 404);
  assert.equal((await call('GET', `/employer/applications/${appId}/resume`, { token: emp2 })).status, 404);
  assert.equal((await call('PATCH', `/employer/applications/${appId}/status`, { token: emp2, json: { status: 'Hired' } })).status, 404);
  assert.equal((await call('GET', `/employer/applications/${appId}`, { token: emp })).status, 200);
  const r = await call('GET', `/employer/applications/${appId}/resume`, { token: emp });
  assert.equal(r.status, 200); assert.match(r.body, /^%PDF/);
});

test('status updates and withdrawal rules', async () => {
  const set = (status) => call('PATCH', `/employer/applications/${appId}/status`, { token: emp, json: { status } });
  const withdraw = (token) => call('PATCH', `/candidate/applications/${appId}/withdraw`, { token });
  assert.equal((await set('Withdrawn')).status, 422);
  assert.equal((await set('Shortlisted')).status, 200);
  assert.equal((await call('GET', '/employer/stats', { token: emp })).body.shortlisted, 1);
  assert.equal((await withdraw(cand)).status, 409);
  assert.equal((await set('Reviewed')).status, 200);
  assert.equal((await withdraw(cand2)).status, 409);
  assert.equal((await withdraw(cand)).status, 200);
  assert.equal((await set('Hired')).status, 409);
  assert.equal((await call('GET', `/employer/applications/${appId}/resume`, { token: emp })).status, 403);
});

test('profile, education, experience and company', async () => {
  assert.equal((await call('PUT', '/candidate/profile', { token: cand, json: { name: 'New Name', phone: '', headline: 'Dev', skills: ['React'] } })).status, 200);
  const e = await call('POST', '/candidate/education', { token: cand, json: { institution: 'JU', degree: 'BSc', start_year: 2020, end_year: '' } });
  assert.equal(e.status, 201, JSON.stringify(e.body));
  assert.equal((await call('DELETE', `/candidate/education/${e.body.id}`, { token: cand2 })).status, 404);
  const x = await call('POST', '/candidate/experience', { token: cand, json: { company: 'Acme', title: 'Dev', start_date: '2022-01-01', end_date: '', description: '' } });
  assert.equal(x.status, 201, JSON.stringify(x.body));
  const p = (await call('GET', '/candidate/profile', { token: cand })).body.profile;
  assert.equal(p.skills[0], 'React'); assert.equal(p.hasResume, true); assert.ok(!('resume_path' in p));
  const f = new FormData(); f.append('name', 'Renamed Co'); f.append('website', 'https://example.com');
  f.append('logo', new Blob([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10])]), 'l.png');
  const c = await call('PUT', '/employer/company', { token: emp, form: f });
  assert.equal(c.status, 200, JSON.stringify(c.body)); assert.ok(c.body.company.logo_path);
});

test('deleting a job and logging out', async () => {
  assert.equal((await call('DELETE', `/jobs/${jobId}`, { token: emp })).status, 204);
  assert.equal((await call('GET', `/jobs/${jobId}`)).status, 404);
  assert.equal((await call('POST', '/auth/logout', { token: cand })).status, 204);
  assert.equal((await call('GET', '/auth/me', { token: cand })).status, 401);
});
