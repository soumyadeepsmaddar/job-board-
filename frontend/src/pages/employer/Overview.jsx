import { Link } from 'react-router-dom';
import useFetch from '../../lib/useFetch.js';
import { date } from '../../lib/format.js';
import { Empty, ErrorState, Loading, Status } from '../../components/ui.jsx';

export default function Overview() {
  const { data, error, loading, reload } = useFetch('/employer/stats');
  if (loading) return <Loading />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  return (
    <>
      <div className="title-row">
        <h1>Overview</h1>
        <Link className="btn" to="/employer/jobs/new">Create job</Link>
      </div>
      <div className="stats">
        {[['Total jobs posted', data.totalJobs], ['Active jobs', data.activeJobs], ['Applications received', data.applications],
          ['Shortlisted', data.shortlisted]].map(([label, n]) => <div key={label}><strong>{n}</strong><span>{label}</span></div>)}
      </div>
      <h2>Recent applications</h2>
      {!data.recent.length && <Empty title="No applications yet"><p>They will appear here when candidates apply.</p></Empty>}
      <ul className="list">
        {data.recent.map((a) => (
          <li key={a.id}>
            <Link to={`/employer/applications/${a.id}`}>{a.full_name} for {a.title}</Link>
            <span><Status value={a.status} /> <small>{date(a.applied_at)}</small></span>
          </li>
        ))}
      </ul>
    </>
  );
}
