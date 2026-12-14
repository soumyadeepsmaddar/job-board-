// Salaries are annual, in rupees. Change this file to use another currency.
const trim = (n) => Number(n.toFixed(1)).toString();
export const money = (n) => (n >= 10000000 ? `₹${trim(n / 10000000)}Cr` : n >= 100000 ? `₹${trim(n / 100000)}L` : `₹${Number(n).toLocaleString('en-IN')}`);
export const salaryRange = (min, max) => `${money(min)} to ${money(max)}`;
export const date = (value) =>
  value ? new Date(value.length === 10 ? `${value}T00:00` : value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '';
export const lines = (text) => (text || '').split('\n').map((l) => l.trim()).filter(Boolean);
export const splitList = (text) => text.split(',').map((s) => s.trim()).filter(Boolean);
