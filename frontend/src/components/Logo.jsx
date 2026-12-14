import { API_URL } from '../lib/api.js';

export default function Logo({ name, path }) {
  return path
    ? <img className="logo" src={`${API_URL}/uploads/logos/${path}`} alt={`${name} logo`} />
    : <span className="logo" aria-hidden="true">{name?.[0]?.toUpperCase()}</span>;
}
