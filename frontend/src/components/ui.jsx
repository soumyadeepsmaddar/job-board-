export const Loading = ({ label = 'Loading…' }) => (
  <div className="state" role="status"><span className="spinner" aria-hidden="true" />{label}</div>
);
export const ErrorState = ({ message, onRetry }) => (
  <div className="state" role="alert">
    <p>{message}</p>
    {onRetry && <button className="btn ghost" onClick={onRetry}>Try again</button>}
  </div>
);
export const Empty = ({ title, children }) => (
  <div className="state empty"><h3>{title}</h3>{children}</div>
);
export const Alert = ({ type = 'error', children }) =>
  children ? <div className={`alert ${type}`} role={type === 'error' ? 'alert' : 'status'}>{children}</div> : null;
export const Status = ({ value }) => <span className={`status ${value.toLowerCase()}`}>{value}</span>;

export function Field({ label, hint, as: Tag = 'input', children, ...props }) {
  return (
    <label className="field">
      <span>{label}</span>
      {Tag === 'select' ? <select {...props}>{children}</select> : <Tag {...props} />}
      {hint && <small>{hint}</small>}
    </label>
  );
}

export function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  return (
    <nav className="pagination" aria-label="Pagination">
      <button className="btn ghost" disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>
      <span>Page {page} of {pages}</span>
      <button className="btn ghost" disabled={page >= pages} onClick={() => onChange(page + 1)}>Next</button>
    </nav>
  );
}
