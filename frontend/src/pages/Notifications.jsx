import { Link } from 'react-router-dom';
import api from '../lib/api.js';
import useFetch from '../lib/useFetch.js';
import { date } from '../lib/format.js';
import { Empty, ErrorState, Loading } from '../components/ui.jsx';

export default function Notifications() {
  const { data, error, loading, reload } = useFetch('/notifications');
  const readAll = async () => {
    await api.patch('/notifications/read-all');
    reload();
  };
  return (
    <div className="wrap page narrow">
      <div className="title-row">
        <h1>Notifications</h1>
        {data?.unread > 0 && <button className="btn ghost" onClick={readAll}>Mark all as read</button>}
      </div>
      {loading && <Loading />}
      {error && <ErrorState message={error} onRetry={reload} />}
      {data && !data.notifications.length && <Empty title="Nothing yet"><p>Updates about applications will appear here.</p></Empty>}
      <ul className="list">
        {data?.notifications.map((n) => (
          <li key={n.id} className={n.is_read ? '' : 'unread'}>
            <Link to={n.link || '#'}>{n.message}</Link>
            <small>{date(n.created_at)}</small>
          </li>
        ))}
      </ul>
    </div>
  );
}
