import { money } from '../lib/format.js';

// One shared scale (up to ₹40L a year), so pay can be compared at a glance across jobs.
const SCALE = 4000000;

export default function SalaryBar({ min, max }) {
  const left = Math.min((min / SCALE) * 100, 96);
  const width = Math.max(Math.min((max / SCALE) * 100, 100) - left, 4);
  return (
    <div className="salary">
      <strong>{money(min)} to {money(max)}</strong><span> a year</span>
      <div className="salary-track" aria-hidden="true"><i style={{ left: `${left}%`, width: `${width}%` }} /></div>
    </div>
  );
}
