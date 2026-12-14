import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from '../lib/auth.jsx';
import { errorMessage } from '../lib/api.js';
import { Alert, Field } from '../components/ui.jsx';

export default function Login() {
  const { user, login } = useAuth();
  const { state } = useLocation();
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  // Also handles the redirect right after a successful login.
  if (user) return <Navigate to={state?.from || homeFor(user)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await login(Object.fromEntries(new FormData(e.target)));
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  };

  return (
    <div className="wrap page auth">
      <h1>Log in</h1>
      <form className="panel" onSubmit={submit}>
        <Field label="Email" name="email" type="email" autoComplete="email" required />
        <Field label="Password" name="password" type="password" autoComplete="current-password" required />
        <Alert>{error}</Alert>
        <button className="btn block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
      <p>New here? <Link to="/register" state={state}>Create an account</Link></p>
    </div>
  );
}
