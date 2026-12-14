import { Link, useSearchParams } from 'react-router-dom';
import useFetch from '../../lib/useFetch.js';
import { date } from '../../lib/format.js';
import { Empty, ErrorState, Loading, Pagination, Status } from '../../components/ui.jsx';

const STATUSES = ['Pending', 'Reviewed', 'Shortlisted', 'Rejected', 'Hired', 'Withdrawn'];

export default function Applications() {
  const [params, setParams] = useSearchParams();
  const { data, error, loading, reload } = useFetch(`/employer/applications?${params}`);
  const jobs = useFetch('/employer/jobs');
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (key !== 'page') next.delete('page');
    if (value) next.set(key, value); else next.delete(key);
    setParams(next);
  };

  return (
    <>
      <h1>Applications</h1>
      <div className="toolbar">
        <label className="inline">Job
          <select value={params.get('jobId') || ''} onChange={(e) => set('jobId', e.target.value)}>
            <option value="">All jobs</option>
            {jobs.data?.jobs.map((j) => <option key={j.id} value={j.id}>{j.title}</option>)}
          </select>
        </label>
        <label className="inline">Status
          <select value={params.get('status') || ''} onChange={(e) => set('status', e.target.value)}>
            <option value="">Any status</option>
            {STATUSES.map((s) => <option key={s}>{s}</option>)}
          </select>
        </label>
      </div>
      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !data.applications.length && <Empty title="No applications to show"><p>Change the filters, or wait for candidates to apply.</p></Empty>}
      <ul className="list">
        {data?.applications.map((a) => (
          <li key={a.id}>
            <div>
              <Link to={`/employer/applications/${a.id}`}>{a.full_name}</Link>
              <small>{a.title}, applied {date(a.applied_at)}</small>
            </div>
            <Status value={a.status} />
          </li>
        ))}
      </ul>
      {data && <Pagination page={data.page} pages={data.pages} onChange={(p) => set('page', p)} />}
    </>
  );
}
