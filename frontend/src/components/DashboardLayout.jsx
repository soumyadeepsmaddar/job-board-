import { NavLink, Outlet } from 'react-router-dom';

export default function DashboardLayout({ links }) {
  return (
    <div className="wrap page dashboard">
      <aside>
        <nav aria-label="Dashboard">
          {links.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}
        </nav>
      </aside>
      <section><Outlet /></section>
    </div>
  );
}
