import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../../lib/api.js';
import useFetch from '../../lib/useFetch.js';
import { date } from '../../lib/format.js';
import { Alert, Empty, ErrorState, Loading } from '../../components/ui.jsx';

export default function MyJobs() {
  const { data, error, loading, reload } = useFetch('/employer/jobs');
  const [failure, setFailure] = useState('');

  const remove = async (job) => {
    const warning = job.applicants ? ` This also deletes its ${job.applicants} application(s). To keep them, edit the job and set it to Closed.` : '';
    if (!window.confirm(`Delete "${job.title}"?${warning}`)) return;
    setFailure('');
    try {
      await api.delete(`/jobs/${job.id}`);
      reload();
    } catch (err) {
      setFailure(errorMessage(err));
    }
  };

  return (
    <>
      <div className="title-row">
        <h1>Posted jobs</h1>
        <Link className="btn" to="/employer/jobs/new">Create job</Link>
      </div>
      <Alert>{failure}</Alert>
      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !data.jobs.length && <Empty title="You have not posted a job yet"><Link className="btn" to="/employer/jobs/new">Create your first job</Link></Empty>}
      <ul className="list">
        {data?.jobs.map((j) => (
          <li key={j.id}>
            <div>
              <Link to={`/jobs/${j.id}`}>{j.title}</Link>
              <small>{j.location}, {j.job_type}. Apply by {date(j.deadline)}. {j.status === 'closed' ? 'Closed' : j.expired ? 'Expired' : 'Active'}</small>
            </div>
            <div className="actions">
              <Link className="btn ghost" to={`/employer/applications?jobId=${j.id}`}>Applications ({j.applicants})</Link>
              <Link className="btn ghost" to={`/employer/jobs/${j.id}/edit`}>Edit</Link>
              <button className="btn danger" onClick={() => remove(j)}>Delete</button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
