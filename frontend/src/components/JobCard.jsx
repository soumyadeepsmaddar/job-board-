import { Link } from 'react-router-dom';
import Logo from './Logo.jsx';
import SalaryBar from './SalaryBar.jsx';
import { useAuth } from '../lib/auth.jsx';
import { date } from '../lib/format.js';

export default function JobCard({ job }) {
  const { user } = useAuth();
  return (
    <article className="job-card">
      <header>
        <Logo name={job.company} path={job.logo_path} />
        <div>
          <h3><Link to={`/jobs/${job.id}`}>{job.title}</Link></h3>
          <p>{job.company}</p>
        </div>
      </header>
      <ul className="tags">
        <li>{job.location}</li>
        <li>{job.job_type}</li>
        <li>{job.experience_level} level</li>
      </ul>
      <SalaryBar min={job.salary_min} max={job.salary_max} />
      <footer>
        <small>Posted {date(job.created_at)}</small>
        {user?.role === 'employer'
          ? <Link className="btn ghost" to={`/jobs/${job.id}`}>View job</Link>
          : <Link className="btn" to={`/jobs/${job.id}/apply`}>Apply now</Link>}
      </footer>
    </article>
  );
}
