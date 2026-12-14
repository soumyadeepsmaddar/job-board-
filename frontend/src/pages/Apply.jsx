import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { errorMessage } from '../lib/api.js';
import useFetch from '../lib/useFetch.js';
import { Alert, Empty, ErrorState, Field, Loading } from '../components/ui.jsx';

// ProtectedRoute has already checked that a candidate is logged in.
export default function Apply() {
  const { id } = useParams();
  const job = useFetch(`/jobs/${id}`);
  const check = useFetch(`/candidate/applications/check/${id}`);
  const profile = useFetch('/candidate/profile');
  const failed = job.error || check.error || profile.error;

  if (failed) return <div className="wrap page"><ErrorState message={failed} /></div>;
  if (job.loading || check.loading || profile.loading) return <Loading />;
  return <ApplyForm job={job.data.job} applied={check.data.applied} profile={profile.data.profile} />;
}

function ApplyForm({ job, applied, profile }) {
  const [form, setForm] = useState({ full_name: profile.name, email: profile.email, phone: profile.phone || '', cover_letter: '' });
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const input = (name) => ({ name, value: form[name], required: true, onChange: (e) => setForm({ ...form, [name]: e.target.value }) });

  const notice = (title, text) => (
    <div className="wrap page narrow">
      <Empty title={title}>
        <p>{text}</p>
        <div className="actions">
          <Link className="btn" to="/candidate/applications">Track applications</Link>
          <Link className="btn ghost" to="/jobs">Find more jobs</Link>
        </div>
      </Empty>
    </div>
  );
  if (done) return notice('Application sent', `${job.company} has your application for ${job.title}. A confirmation email is on its way.`);
  if (applied) return notice('You already applied', `You can only apply once to ${job.title} at ${job.company}.`);
  if (!job.is_open) return notice('Applications are closed', 'This job is no longer accepting applications.');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!file && !profile.hasResume) return setError('Upload a resume to apply.');
    if (file && file.size > 5 * 1024 * 1024) return setError('Your resume must be 5 MB or smaller.');
    if (form.cover_letter.trim().length < 30) return setError('Cover letter must be at least 30 characters.');
    const body = new FormData();
    Object.entries(form).forEach(([k, v]) => body.append(k, v));
    if (file) body.append('resume', file);
    setBusy(true);
    try {
      await api.post(`/candidate/applications/${job.id}`, body);
      setDone(true);
      window.scrollTo(0, 0);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="wrap page narrow">
      <h1>Apply for {job.title}</h1>
      <p><Link to={`/jobs/${job.id}`}>{job.company}, {job.location}</Link></p>
      <form className="panel" onSubmit={submit}>
        <Field label="Full name" maxLength="100" {...input('full_name')} />
        <div className="pair">
          <Field label="Email" type="email" {...input('email')} />
          <Field label="Phone" type="tel" placeholder="+91 98765 43210" {...input('phone')} />
        </div>
        <Field label="Resume" type="file" accept=".pdf,.doc,.docx" onChange={(e) => setFile(e.target.files[0] || null)}
          hint={profile.hasResume ? `Leave empty to send your saved resume (${profile.resume_name}).` : 'PDF, DOC or DOCX, up to 5 MB.'} />
        <Field label="Cover letter" as="textarea" rows="8" maxLength="5000" placeholder="Why this job, and what you would bring to it"
          hint={`${form.cover_letter.length} of 5000 characters, at least 30`} {...input('cover_letter')} />
        <Alert>{error}</Alert>
        <button className="btn" disabled={busy}>{busy ? 'Sending…' : 'Send application'}</button>
      </form>
    </div>
  );
}
