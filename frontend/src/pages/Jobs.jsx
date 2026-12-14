import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import useFetch from '../lib/useFetch.js';
import JobCard from '../components/JobCard.jsx';
import { Empty, ErrorState, Field, Loading, Pagination } from '../components/ui.jsx';

const LAKH = 100000;
const KEYS = ['q', 'location', 'type', 'experience', 'category', 'minSalary', 'maxSalary'];

// Salary is typed in lakhs and sent to the API in rupees.
const fromParams = (params) => Object.fromEntries(KEYS.map((k) => {
  const v = params.get(k) || '';
  return [k, v && k.endsWith('Salary') ? String(Number(v) / LAKH) : v];
}));

function Filters({ params, meta, onApply }) {
  const [form, setForm] = useState(() => fromParams(params));
  const [open, setOpen] = useState(false);
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const input = (name) => ({ name, value: form[name], onChange: set });

  const submit = (e) => {
    e.preventDefault();
    setOpen(false);
    onApply(Object.fromEntries(Object.entries(form)
      .map(([k, v]) => [k, v.trim() && k.endsWith('Salary') ? String(Math.round(Number(v) * LAKH)) : v.trim()])
      .filter(([, v]) => v)));
  };

  return (
    <form className={`filters ${open ? 'open' : ''}`} onSubmit={submit}>
      <Field label="Search" placeholder="Title, company or keyword" {...input('q')} />
      <button type="button" className="btn ghost filters-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>
        {open ? 'Hide filters' : 'Show filters'}
      </button>
      <div className="more">
        <Field label="Location" placeholder="Any location" list="locations" {...input('location')} />
        <datalist id="locations">{meta?.locations.map((l) => <option key={l} value={l} />)}</datalist>
        <Field label="Category" as="select" {...input('category')}>
          <option value="">All categories</option>
          {meta?.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Field>
        <Field label="Job type" as="select" {...input('type')}>
          <option value="">Any type</option>
          {meta?.types.map((t) => <option key={t}>{t}</option>)}
        </Field>
        <Field label="Experience level" as="select" {...input('experience')}>
          <option value="">Any level</option>
          {meta?.levels.map((l) => <option key={l}>{l}</option>)}
        </Field>
        <fieldset className="salary-filter">
          <legend>Salary, ₹ lakh a year</legend>
          <div className="pair">
          <Field label="Minimum" type="number" min="0" max="10000" step="0.5" {...input('minSalary')} />
          <Field label="Maximum" type="number" min="0" max="10000" step="0.5" {...input('maxSalary')} />
        </div>
        </fieldset>
      </div>
      <button className="btn">Search</button>
      <button type="button" className="btn ghost" onClick={() => onApply({})}>Clear all</button>
    </form>
  );
}

export default function Jobs() {
  const [params, setParams] = useSearchParams();
  const meta = useFetch('/jobs/meta');
  const jobs = useFetch(`/jobs?${params}`);
  const sort = params.get('sort') || 'latest';

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => next.set(k, v));
    setParams(next);
  };
  const filterKey = KEYS.map((k) => params.get(k)).join('|');

  return (
    <div className="wrap page">
      <h1>Find jobs</h1>
      <div className="listing">
        {/* The key resets the form when the URL changes, e.g. with the back button. */}
        <Filters key={filterKey} params={params} meta={meta.data} onApply={(f) => setParams({ ...f, sort })} />
        <section aria-live="polite">
          <div className="title-row">
            <p>{jobs.data ? `${jobs.data.total} open ${jobs.data.total === 1 ? 'job' : 'jobs'}` : ''}</p>
            <label className="inline">Sort by
              <select value={sort} onChange={(e) => update({ sort: e.target.value, page: 1 })}>
                <option value="latest">Latest</option>
                <option value="oldest">Oldest</option>
              </select>
            </label>
          </div>
          {jobs.loading && <Loading label="Finding jobs…" />}
          {jobs.error && <ErrorState message={jobs.error} onRetry={jobs.reload} />}
          {jobs.data && !jobs.data.jobs.length && (
            <Empty title="No jobs match these filters">
              <p>Remove a filter or try a broader search.</p>
              <button className="btn" onClick={() => setParams({})}>Show all jobs</button>
            </Empty>
          )}
          {jobs.data && (
            <>
              <div className="grid two">{jobs.data.jobs.map((j) => <JobCard key={j.id} job={j} />)}</div>
              <Pagination page={jobs.data.page} pages={jobs.data.pages} onChange={(page) => { update({ page }); window.scrollTo(0, 0); }} />
            </>
          )}
        </section>
      </div>
    </div>
  );
}
