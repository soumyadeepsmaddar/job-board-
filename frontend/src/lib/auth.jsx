import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import api, { TOKEN_KEY } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);
export const homeFor = (user) => (user.role === 'employer' ? '/employer' : '/candidate');

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(!localStorage.getItem(TOKEN_KEY));

  const clear = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setUser(null);
  }, []);

  useEffect(() => {
    if (localStorage.getItem(TOKEN_KEY)) {
      api.get('/auth/me').then((r) => setUser(r.data.user)).catch(() => {}).finally(() => setReady(true));
    }
    window.addEventListener('session-ended', clear);
    return () => window.removeEventListener('session-ended', clear);
  }, [clear]);

  const enter = async (path, body) => {
    const { data } = await api.post(path, body);
    localStorage.setItem(TOKEN_KEY, data.token);
    setUser(data.user);
    return data.user;
  };

  const value = {
    user,
    ready,
    setUser,
    login: (body) => enter('/auth/login', body),
    register: (body) => enter('/auth/register', body),
    logout: async () => {
      await api.post('/auth/logout').catch(() => {});
      clear();
    },
  };
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
