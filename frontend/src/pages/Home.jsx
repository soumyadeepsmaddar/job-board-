import { Link, useNavigate } from 'react-router-dom';
import useFetch from '../lib/useFetch.js';
import JobCard from '../components/JobCard.jsx';
import SalaryBar from '../components/SalaryBar.jsx';
import { useAuth } from '../lib/auth.jsx';
import { Empty, ErrorState, Loading } from '../components/ui.jsx';

function JobGrid({ result }) {
  if (result.loading) return <Loading />;
  if (result.error) return <ErrorState message={result.error} onRetry={result.reload} />;
  if (!result.data.jobs.length) return <Empty title="No openings yet"><p>Check back soon.</p></Empty>;
  return <div className="grid">{result.data.jobs.map((j) => <JobCard key={j.id} job={j} />)}</div>;
}

export default function Home() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const featured = useFetch('/jobs?featured=true&limit=6');
  const latest = useFetch('/jobs?limit=6');
  const meta = useFetch('/jobs/meta');

  const search = (e) => {
    e.preventDefault();
    const params = new URLSearchParams([...new FormData(e.target)].filter(([, v]) => v.trim()));
    navigate(`/jobs?${params}`);
  };

  return (
    <>
      <section className="hero">
        <div className="wrap">
          <div>
            <h1>See the salary before you apply.</h1>
            <p>Every opening on Payline lists its pay range, so you can spend your time on jobs that fit.</p>
            <form className="search" onSubmit={search} role="search">
              <input name="q" placeholder="Job title, company or keyword" aria-label="Job title, company or keyword" />
              <input name="location" placeholder="Location" aria-label="Location" />
              <button className="btn">Search jobs</button>
            </form>
          </div>
          <div className="pay-board">
            <h2>Pay on featured roles</h2>
            {featured.data?.jobs.slice(0, 4).map((j) => (
              <Link key={j.id} to={`/jobs/${j.id}`}>
                <span>{j.title}<small>{j.company}</small></span>
                <SalaryBar min={j.salary_min} max={j.salary_max} />
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap section">
        <h2>Featured jobs</h2>
        <JobGrid result={featured} />
      </section>

      <section className="band">
        <div className="wrap section">
          <h2>Popular categories</h2>
          <div className="categories">
            {meta.loading && <Loading />}
            {meta.data?.categories.slice(0, 8).map((c) => (
              <Link key={c.id} to={`/jobs?category=${c.id}`}>
                <strong>{c.name}</strong>
                <span>{c.open_jobs} open {c.open_jobs === 1 ? 'job' : 'jobs'}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="wrap section">
        <div className="title-row">
          <h2>Latest openings</h2>
          <Link to="/jobs">See all jobs</Link>
        </div>
        <JobGrid result={latest} />
      </section>

      <section className="wrap section cta">
        <div>
          <h2>Looking for work?</h2>
          <p>Build a profile once, upload your resume and follow every application in one place.</p>
          <Link className="btn" to={user ? '/jobs' : '/register?role=candidate'}>{user ? 'Find jobs' : 'Create a candidate account'}</Link>
        </div>
        <div>
          <h2>Hiring?</h2>
          <p>Post a role, review applicants and move them from Pending to Hired.</p>
          <Link className="btn light" to={user?.role === 'employer' ? '/employer/jobs/new' : '/register?role=employer'}>Post a job</Link>
        </div>
      </section>
    </>
  );
}
