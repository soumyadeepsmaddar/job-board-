import { Link, useParams } from 'react-router-dom';
import useFetch from '../lib/useFetch.js';
import Logo from '../components/Logo.jsx';
import SalaryBar from '../components/SalaryBar.jsx';
import { useAuth } from '../lib/auth.jsx';
import { date, lines } from '../lib/format.js';
import { ErrorState, Loading, Status } from '../components/ui.jsx';

function ApplyBox({ job }) {
  const { user } = useAuth();
  if (!job.is_open) return <p><strong>Applications are closed.</strong></p>;
  if (user?.role === 'employer') return <p>Log in with a candidate account to apply.</p>;
  if (user) return <CandidateApply jobId={job.id} />;
  return <Link className="btn block" to={`/jobs/${job.id}/apply`}>Log in to apply</Link>;
}

function CandidateApply({ jobId }) {
  const { data, loading } = useFetch(`/candidate/applications/check/${jobId}`);
  if (loading) return <Loading />;
  if (data?.applied) {
    return <p>You applied for this job. <Status value={data.status} /><br /><Link to="/candidate/applications">Track your application</Link></p>;
  }
  return <Link className="btn block" to={`/jobs/${jobId}/apply`}>Apply now</Link>;
}

export default function JobDetails() {
  const { id } = useParams();
  const { data, error, loading, reload } = useFetch(`/jobs/${id}`);
  if (loading) return <Loading />;
  if (error) return <div className="wrap page"><ErrorState message={error} onRetry={reload} /></div>;
  const { job } = data;

  return (
    <div className="wrap page">
      <header className="job-head">
        <Logo name={job.company} path={job.logo_path} />
        <div>
          <h1>{job.title}</h1>
          <p>{job.company}, {job.location}</p>
        </div>
      </header>
      <div className="detail">
        <article className="panel prose">
          <h2>Job description</h2>
          {lines(job.description).map((l, i) => <p key={i}>{l}</p>)}
          <h2>Responsibilities</h2>
          <ul>{lines(job.responsibilities).map((l, i) => <li key={i}>{l}</li>)}</ul>
          <h2>Required qualifications</h2>
          <ul>{lines(job.qualifications).map((l, i) => <li key={i}>{l}</li>)}</ul>
          <h2>Required skills</h2>
          <ul className="tags">{job.skills.map((s) => <li key={s}>{s}</li>)}</ul>
          <h2>About {job.company}</h2>
          <p>{job.company_description || 'This company has not added a description yet.'}</p>
          <p>
            {[job.industry, job.company_location].filter(Boolean).join(', ')}
            {job.website && <><br /><a href={job.website} target="_blank" rel="noreferrer noopener">{job.website}</a></>}
          </p>
        </article>
        <aside className="panel">
          <SalaryBar min={job.salary_min} max={job.salary_max} />
          <dl>
            <dt>Location</dt><dd>{job.location}</dd>
            <dt>Employment type</dt><dd>{job.job_type}</dd>
            <dt>Experience</dt><dd>{job.experience_level} level</dd>
            <dt>Category</dt><dd>{job.category}</dd>
            <dt>Posted</dt><dd>{date(job.created_at)}</dd>
            <dt>Apply by</dt><dd>{date(job.deadline)}</dd>
          </dl>
          <ApplyBox job={job} />
        </aside>
      </div>
    </div>
  );
}
