import axios from 'axios';

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';
export const TOKEN_KEY = 'payline_token';

const api = axios.create({ baseURL: `${API_URL}/api` });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

api.interceptors.response.use(undefined, (error) => {
  // An expired or revoked token signs the user out everywhere in the app.
  if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY) && !error.config.url.startsWith('/auth/login')) {
    window.dispatchEvent(new Event('session-ended'));
  }
  return Promise.reject(error);
});

export const errorMessage = (error) =>
  error.response?.data?.message || 'Could not reach the server. Check that the API is running, then try again.';

export async function downloadFile(url, filename) {
  const { data } = await api.get(url, { responseType: 'blob' });
  const href = URL.createObjectURL(data);
  const a = Object.assign(document.createElement('a'), { href, download: filename || 'resume' });
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(href);
}

export default api;
