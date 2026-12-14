import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { homeFor, useAuth } from '../lib/auth.jsx';
import api from '../lib/api.js';

function Navbar() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
    if (user) api.get('/notifications').then((r) => setUnread(r.data.unread)).catch(() => {});
  }, [pathname, user]);

  const signOut = async () => {
    navigate('/');
    await logout();
  };

  return (
    <header className="navbar">
      <div className="wrap">
        <Link to="/" className="brand">Payline</Link>
        <button className="menu-toggle" aria-expanded={open} onClick={() => setOpen(!open)}>Menu</button>
        <nav className={open ? 'open' : ''}>
          <NavLink to="/jobs" end>Find jobs</NavLink>
          {user?.role !== 'candidate' && <NavLink to="/employer/jobs/new">Post a job</NavLink>}
          <span className="spacer" />
          {user ? (
            <>
              <NavLink to="/notifications">Notifications{unread > 0 && <b className="badge">{unread}</b>}</NavLink>
              <NavLink to={homeFor(user)} end>Dashboard</NavLink>
              <button className="btn ghost" onClick={signOut}>Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login">Login</NavLink>
              <Link className="btn" to="/register">Register</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}

const Footer = () => (
  <footer className="footer">
    <div className="wrap">
      <div>
        <Link to="/" className="brand">Payline</Link>
        <p>A job board where every listing states its salary.</p>
      </div>
      <div>
        <h4>Candidates</h4>
        <Link to="/jobs">Find jobs</Link>
        <Link to="/register?role=candidate">Create a profile</Link>
        <Link to="/candidate/applications">Track applications</Link>
      </div>
      <div>
        <h4>Employers</h4>
        <Link to="/register?role=employer">Register your company</Link>
        <Link to="/employer/jobs/new">Post a job</Link>
        <Link to="/employer">Employer dashboard</Link>
      </div>
      <div>
        <h4>Contact</h4>
        <a href="mailto:hello@example.com">hello@example.com</a>
        <a href="tel:+910000000000">+91 00000 00000</a>
        <span>Kolkata, India</span>
      </div>
    </div>
  </footer>
);

export default function Layout() {
  return (
    <>
      <Navbar />
      <main><Outlet /></main>
      <Footer />
    </>
  );
}
