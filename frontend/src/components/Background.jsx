import { date } from '../lib/format.js';

export function ExperienceItem({ e }) {
  return (
    <div>
      <strong>{e.title}, {e.company}</strong>
      <small>{date(e.start_date)} to {e.end_date ? date(e.end_date) : 'present'}</small>
      {e.description && <p>{e.description}</p>}
    </div>
  );
}

export function EducationItem({ e }) {
  return (
    <div>
      <strong>{e.degree}</strong>
      <small>{e.institution}, {e.start_year} to {e.end_year || 'present'}</small>
    </div>
  );
}
