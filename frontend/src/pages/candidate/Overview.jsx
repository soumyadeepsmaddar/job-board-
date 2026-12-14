import { Link } from 'react-router-dom';
import useFetch from '../../lib/useFetch.js';
import { ErrorState, Loading, Status } from '../../components/ui.jsx';

export default function Overview() {
  const profile = useFetch('/candidate/profile');
  const apps = useFetch('/candidate/applications');
  if (profile.error || apps.error) return <ErrorState message={profile.error || apps.error} />;
  if (profile.loading || apps.loading) return <Loading />;
  const p = profile.data.profile;
  const list = apps.data.applications;
  const missing = [
    [!p.headline, 'a headline'], [!p.phone, 'your phone number'], [!p.hasResume, 'your resume'], [!p.skills.length, 'skills'],
    [!p.education.length, 'education'], [!p.experience.length, 'work experience'],
  ].filter(([m]) => m).map(([, label]) => label);
  const count = (s) => list.filter((a) => a.status === s).length;

  return (
    <>
      <h1>Hello, {p.name}</h1>
      <div className="stats">
        {[['Applications', list.length], ['Pending', count('Pending')], ['Shortlisted', count('Shortlisted')], ['Hired', count('Hired')]]
          .map(([label, n]) => <div key={label}><strong>{n}</strong><span>{label}</span></div>)}
      </div>
      <div className="panel">
        <h2>Your profile</h2>
        <p>{p.headline || 'No headline yet'}{p.location && `, ${p.location}`}</p>
        {missing.length > 0 ? <p>Still to add: {missing.join(', ')}.</p> : <p>Your profile is complete.</p>}
        <Link className="btn" to="/candidate/profile">Edit profile</Link>
      </div>
      {list.length > 0 && <h2>Recent applications</h2>}
      <ul className="list">
        {list.slice(0, 3).map((a) => (
          <li key={a.id}><Link to={`/jobs/${a.job_id}`}>{a.title}, {a.company}</Link><Status value={a.status} /></li>
        ))}
      </ul>
    </>
  );
}
