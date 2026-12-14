import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { homeFor, useAuth } from '../lib/auth.jsx';
import { Empty, Loading } from './ui.jsx';

// Hides pages in the browser. The API enforces the same rules on every request.
export default function ProtectedRoute({ role }) {
  const { user, ready } = useAuth();
  const location = useLocation();
  if (!ready) return <Loading />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) {
    return (
      <div className="wrap page">
        <Empty title={`This page is for ${role}s`}>
          <p>You are logged in as a {user.role}.</p>
          <Link className="btn" to={homeFor(user)}>Go to your dashboard</Link>
        </Empty>
      </div>
    );
  }
  return <Outlet />;
}
