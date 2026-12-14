import { useRef, useState } from 'react';
import api, { downloadFile, errorMessage } from '../../lib/api.js';
import useFetch from '../../lib/useFetch.js';
import { useAuth } from '../../lib/auth.jsx';
import { splitList } from '../../lib/format.js';
import { Alert, ErrorState, Field, Loading } from '../../components/ui.jsx';
import { EducationItem, ExperienceItem } from '../../components/Background.jsx';

export default function Profile() {
  const { data, error, reload } = useFetch('/candidate/profile');
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const p = data.profile;
  return (
    <>
      <h1>Profile and resume</h1>
      <Resume profile={p} reload={reload} />
      <PersonalForm profile={p} />
      <Entries title="Work experience" path="experience" items={p.experience} reload={reload} Item={ExperienceItem}
        fields={[['title', 'Job title'], ['company', 'Company'], ['start_date', 'Start date', 'date'],
          ['end_date', 'End date (empty if current)', 'date', true], ['description', 'What you did', 'textarea', true]]} />
      <Entries title="Education" path="education" items={p.education} reload={reload} Item={EducationItem}
        fields={[['degree', 'Degree or course'], ['institution', 'Institution'], ['start_year', 'Start year', 'number'],
          ['end_year', 'End year (empty if ongoing)', 'number', true]]} />
    </>
  );
}

// Runs a request and keeps its success or error message.
function useAction() {
  const [message, setMessage] = useState({});
  const run = async (action, success) => {
    setMessage({});
    try {
      await action();
      if (success) setMessage({ type: 'success', text: success });
      return true;
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
      return false;
    }
  };
  return [<Alert type={message.type}>{message.text}</Alert>, run];
}

function Resume({ profile, reload }) {
  const [alert, run] = useAction();
  const input = useRef(null);

  const upload = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const body = new FormData();
    body.append('resume', file);
    if (await run(() => api.post('/candidate/resume', body), 'Resume uploaded.')) reload();
    if (input.current) input.current.value = '';
  };
  const remove = async () => {
    if (window.confirm('Remove your saved resume? Applications you already sent keep their copy.')
      && await run(() => api.delete('/candidate/resume'), 'Resume removed.')) reload();
  };

  return (
    <div className="panel">
      <h2>Resume</h2>
      <p>{profile.hasResume ? profile.resume_name : 'No resume uploaded yet.'}</p>
      <label className="field">
        <span>{profile.hasResume ? 'Replace resume' : 'Upload resume'}</span>
        <input ref={input} type="file" accept=".pdf,.doc,.docx" onChange={upload} />
        <small>PDF, DOC or DOCX, up to 5 MB.</small>
      </label>
      {profile.hasResume && (
        <div className="actions">
          <button className="btn ghost" onClick={() => run(() => downloadFile('/candidate/resume', profile.resume_name))}>Download</button>
          <button className="btn danger" onClick={remove}>Remove</button>
        </div>
      )}
      {alert}
    </div>
  );
}

function PersonalForm({ profile }) {
  const { user, setUser } = useAuth();
  const [alert, run] = useAction();

  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    body.skills = splitList(body.skills);
    if (await run(() => api.put('/candidate/profile', body), 'Profile saved.')) setUser({ ...user, name: body.name.trim() });
  };
  const field = (name, label, props) => <Field label={label} name={name} defaultValue={profile[name] || ''} {...props} />;

  return (
    <form className="panel" onSubmit={submit}>
      <h2>Personal information</h2>
      <div className="pair">
        {field('name', 'Full name', { required: true, maxLength: 100 })}
        <Field label="Email" value={profile.email} disabled />
        {field('phone', 'Phone', { type: 'tel', maxLength: 20 })}
        {field('location', 'Location', { maxLength: 120 })}
      </div>
      {field('headline', 'Headline', { maxLength: 120, placeholder: 'e.g. Frontend developer' })}
      {field('summary', 'About you', { as: 'textarea', rows: 4, maxLength: 5000 })}
      <h2>Skills and qualifications</h2>
      <Field label="Skills" name="skills" defaultValue={profile.skills.join(', ')} hint="Separate with commas" />
      {field('qualifications', 'Certifications and other qualifications', { as: 'textarea', rows: 3, maxLength: 5000 })}
      {alert}
      <button className="btn">Save changes</button>
    </form>
  );
}

function Entries({ title, path, items, fields, reload, Item }) {
  const [editing, setEditing] = useState(null); // null = closed, {} = new entry
  const [alert, run] = useAction();

  const submit = async (e) => {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.target));
    const request = () => (editing.id ? api.put(`/candidate/${path}/${editing.id}`, body) : api.post(`/candidate/${path}`, body));
    if (await run(request)) { setEditing(null); reload(); }
  };
  const remove = async (id) => {
    if (window.confirm('Delete this entry?') && await run(() => api.delete(`/candidate/${path}/${id}`))) reload();
  };

  return (
    <div className="panel">
      <div className="title-row">
        <h2>{title}</h2>
        <button className="btn ghost" onClick={() => setEditing({})}>Add entry</button>
      </div>
      {!items.length && !editing && <p>Nothing added yet.</p>}
      {items.map((item) => (
        <div key={item.id} className="entry">
          <Item e={item} />
          <div className="actions">
            <button className="btn ghost" onClick={() => setEditing(item)}>Edit</button>
            <button className="btn danger" onClick={() => remove(item.id)}>Delete</button>
          </div>
        </div>
      ))}
      {editing && (
        <form key={editing.id || 'new'} onSubmit={submit} className="sub-form">
          {fields.map(([name, label, type = 'text', optional]) => (
            <Field key={name} label={label} name={name} defaultValue={editing[name] || ''} required={!optional}
              {...(type === 'textarea' ? { as: 'textarea', rows: 3 } : { type })} />
          ))}
          <div className="actions">
            <button className="btn">Save entry</button>
            <button type="button" className="btn ghost" onClick={() => setEditing(null)}>Cancel</button>
          </div>
        </form>
      )}
      {alert}
    </div>
  );
}
