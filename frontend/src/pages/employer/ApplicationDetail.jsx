import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api, { downloadFile, errorMessage } from '../../lib/api.js';
import useFetch from '../../lib/useFetch.js';
import { date } from '../../lib/format.js';
import { Alert, ErrorState, Loading, Status } from '../../components/ui.jsx';
import { EducationItem, ExperienceItem } from '../../components/Background.jsx';

const STATUSES = ['Pending', 'Reviewed', 'Shortlisted', 'Rejected', 'Hired'];

export default function ApplicationDetail() {
  const { id } = useParams();
  const { data, error, loading, reload } = useFetch(`/employer/applications/${id}`);
  const [message, setMessage] = useState({});

  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  const { application: a, profile: p } = data;

  const run = async (action, success) => {
    setMessage({});
    try {
      await action();
      if (success) setMessage({ type: 'success', text: success });
    } catch (err) {
      setMessage({ type: 'error', text: errorMessage(err) });
    }
    reload();
  };

  return (
    <>
      <p><Link to="/employer/applications">Back to applications</Link></p>
      <h1>{a.full_name}</h1>
      <p>Applied for {a.title} on {date(a.applied_at)}. <Status value={a.status} /></p>
      <Alert type={message.type}>{message.text}</Alert>
      {!p ? <div className="panel"><p>The candidate withdrew this application, so their details are no longer shared.</p></div> : (
        <>
          <div className="toolbar">
            <label className="inline">Application status
              <select value={a.status} onChange={(e) => {
                const status = e.target.value;
                run(() => api.patch(`/employer/applications/${id}/status`, { status }), `Status set to ${status}. The candidate has been notified.`);
              }}>
                {STATUSES.map((s) => <option key={s}>{s}</option>)}
              </select>
            </label>
            <button className="btn" onClick={() => run(() => downloadFile(`/employer/applications/${id}/resume`, a.resume_name))}>Download resume</button>
          </div>
          <div className="panel prose">
            <h2>Contact</h2>
            <p><a href={`mailto:${a.email}`}>{a.email}</a><br />{a.phone}</p>
            <h2>Cover letter</h2>
            <p className="pre">{a.cover_letter}</p>
            <h2>Profile</h2>
            <p><strong>{p.headline}</strong> {p.location}</p>
            {p.summary && <p className="pre">{p.summary}</p>}
            {p.skills.length > 0 && <ul className="tags">{p.skills.map((s) => <li key={s}>{s}</li>)}</ul>}
            {p.qualifications && <><h2>Qualifications</h2><p className="pre">{p.qualifications}</p></>}
            {p.experience.length > 0 && <><h2>Work experience</h2>{p.experience.map((e) => <ExperienceItem key={e.id} e={e} />)}</>}
            {p.education.length > 0 && <><h2>Education</h2>{p.education.map((e) => <EducationItem key={e.id} e={e} />)}</>}
          </div>
        </>
      )}
    </>
  );
}
