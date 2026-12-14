import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../../lib/api.js';
import useFetch from '../../lib/useFetch.js';
import { money, splitList } from '../../lib/format.js';
import { Alert, ErrorState, Field, Loading } from '../../components/ui.jsx';

const BLANK = { title: '', category_id: '', location: '', job_type: 'Full-time', experience_level: 'Entry', salary_min: '',
  salary_max: '', deadline: '', status: 'active', description: '', responsibilities: '', qualifications: '', skills: '' };

export default function JobForm() {
  const { id } = useParams();
  const meta = useFetch('/jobs/meta');
  const job = useFetch(id ? `/employer/jobs/${id}` : '/jobs/meta');
  if (meta.loading || job.loading) return <Loading />;
  if (meta.error || job.error) return <ErrorState message={meta.error || job.error} />;
  const initial = id
    ? Object.fromEntries(Object.keys(BLANK).map((k) => [k, k === 'skills' ? job.data.job.skills.join(', ') : job.data.job[k]]))
    : BLANK;
  return <Editor id={id} initial={initial} meta={meta.data} />;
}

function Editor({ id, initial, meta }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const input = (name) => ({ name, value: form[name], required: true, onChange: (e) => setForm({ ...form, [name]: e.target.value }) });
  const salaryHint = (v) => (v ? `${money(Number(v))} a year` : 'Rupees per year, e.g. 800000');

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const body = { ...form, skills: splitList(form.skills) };
      if (id) await api.put(`/jobs/${id}`, body);
      else await api.post('/jobs', body);
      navigate('/employer/jobs');
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <>
      <h1>{id ? 'Edit job' : 'Create job'}</h1>
      <form className="panel" onSubmit={submit}>
        <Field label="Job title" maxLength="150" {...input('title')} />
        <div className="pair">
          <Field label="Category" as="select" {...input('category_id')}>
            <option value="">Choose a category</option>
            {[...meta.categories].sort((a, b) => a.name.localeCompare(b.name)).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Field>
          <Field label="Location" maxLength="120" placeholder="City, or Remote" {...input('location')} />
          <Field label="Job type" as="select" {...input('job_type')}>{meta.types.map((t) => <option key={t}>{t}</option>)}</Field>
          <Field label="Experience level" as="select" {...input('experience_level')}>{meta.levels.map((l) => <option key={l}>{l}</option>)}</Field>
          <Field label="Minimum salary" type="number" min="0" hint={salaryHint(form.salary_min)} {...input('salary_min')} />
          <Field label="Maximum salary" type="number" min={form.salary_min || 0} hint={salaryHint(form.salary_max)} {...input('salary_max')} />
          <Field label="Application deadline" type="date" {...input('deadline')} />
          <Field label="Status" as="select" {...input('status')}>
            <option value="active">Active</option>
            <option value="closed">Closed</option>
          </Field>
        </div>
        <Field label="Job description" as="textarea" rows="6" {...input('description')} />
        <Field label="Responsibilities" as="textarea" rows="5" hint="One per line" {...input('responsibilities')} />
        <Field label="Required qualifications" as="textarea" rows="5" hint="One per line" {...input('qualifications')} />
        <Field label="Required skills" hint="Separate with commas" placeholder="React, SQL" {...input('skills')} />
        <Alert>{error}</Alert>
        <button className="btn" disabled={busy}>{busy ? 'Saving…' : id ? 'Save changes' : 'Publish job'}</button>
      </form>
    </>
  );
}
