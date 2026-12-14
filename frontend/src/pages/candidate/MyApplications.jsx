import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../../lib/api.js';
import useFetch from '../../lib/useFetch.js';
import { date } from '../../lib/format.js';
import { Alert, Empty, ErrorState, Loading, Status } from '../../components/ui.jsx';

export default function MyApplications() {
  const { data, error, loading, reload } = useFetch('/candidate/applications');
  const [failure, setFailure] = useState('');

  const withdraw = async (a) => {
    if (!window.confirm(`Withdraw your application for ${a.title}? You cannot apply to this job again.`)) return;
    setFailure('');
    try {
      await api.patch(`/candidate/applications/${a.id}/withdraw`);
    } catch (err) {
      setFailure(errorMessage(err));
    }
    reload();
  };

  return (
    <>
      <h1>Applied jobs</h1>
      <Alert>{failure}</Alert>
      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !data.applications.length && <Empty title="You have not applied yet"><Link className="btn" to="/jobs">Find jobs</Link></Empty>}
      <ul className="list">
        {data?.applications.map((a) => (
          <li key={a.id}>
            <div>
              <Link to={`/jobs/${a.job_id}`}>{a.title}</Link>
              <small>{a.company}, {a.location}. Applied {date(a.applied_at)}, updated {date(a.updated_at)}.</small>
              <small>Resume sent: {a.resume_name}</small>
            </div>
            <div className="actions">
              <Status value={a.status} />
              {a.canWithdraw && <button className="btn danger" onClick={() => withdraw(a)}>Withdraw</button>}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
