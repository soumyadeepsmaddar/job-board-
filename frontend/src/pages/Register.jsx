import { useState } from 'react';
import { Link, Navigate, useLocation, useSearchParams } from 'react-router-dom';
import { homeFor, useAuth } from '../lib/auth.jsx';
import { errorMessage } from '../lib/api.js';
import { Alert, Field } from '../components/ui.jsx';

export default function Register() {
  const { user, register } = useAuth();
  const { state } = useLocation();
  const [params] = useSearchParams();
  const [role, setRole] = useState(params.get('role') === 'employer' ? 'employer' : 'candidate');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (user) return <Navigate to={state?.from || homeFor(user)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register({ ...Object.fromEntries(new FormData(e.target)), role });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="wrap page auth">
      <h1>Create your account</h1>
      <form className="panel" onSubmit={submit}>
        <fieldset className="role-switch">
          <legend>I want to</legend>
          {[['candidate', 'Find a job'], ['employer', 'Hire people']].map(([value, label]) => (
            <label key={value} className={role === value ? 'on' : ''}>
              <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />{label}
            </label>
          ))}
        </fieldset>
        <Field label="Your name" name="name" autoComplete="name" minLength="2" maxLength="100" required />
        {role === 'employer' && <Field label="Company name" name="companyName" minLength="2" maxLength="150" required />}
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="new-password" minLength="8" maxLength="72" required
          hint="At least 8 characters, with a letter and a number." />
        <Alert>{error}</Alert>
        <button className="btn block" disabled={busy}>{busy ? 'Creating account…' : 'Register'}</button>
      </form>
      <p>Already registered? <Link to="/login" state={state}>Log in</Link></p>
    </div>
  );
}
