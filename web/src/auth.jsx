import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, post, setToken, getToken } from './api.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [state, setState] = useState({ loading: true, user: null, caps: [], clubs: [], memberships: [] });

  const refresh = useCallback(async () => {
    if (!getToken()) return setState({ loading: false, user: null, clubs: [], memberships: [] });
    try {
      const me = await api('/auth/me');
      setState({ loading: false, ...me });
    } catch {
      setToken(null);
      setState({ loading: false, user: null, clubs: [], memberships: [] });
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  // Returns { mfaRequired, mfaToken } for an admin who must now enter a code; otherwise signs in and returns the user.
  const login = async (email, password, portal) => {
    const r = await post('/auth/login', { email, password, portal });
    if (r.mfaRequired) return { mfaRequired: true, mfaToken: r.mfaToken };
    setToken(r.token);
    await refresh();
    return r.user;
  };
  const loginMfa = async (mfaToken, code) => {
    const r = await post('/auth/login/mfa', { mfaToken, code });
    setToken(r.token);
    await refresh();
    return r.user;
  };
  const register = async (body) => {
    const r = await post('/auth/register', body);
    setToken(r.token);
    await refresh();
    return r.user;
  };
  const logout = () => {
    setToken(null);
    try { localStorage.removeItem('armerd_cart'); } catch { /* ignore */ }
    window.dispatchEvent(new Event('armerd:logout'));
    setState({ loading: false, user: null, clubs: [], memberships: [] });
  };

  return <AuthCtx.Provider value={{ ...state, refresh, login, loginMfa, register, logout }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
// Does the signed-in Armerd admin's role allow this? (The server enforces it; this hides what they can't use.)
export const useCan = () => { const { caps } = useContext(AuthCtx); return (cap) => (caps || []).includes(cap); };

// Which sign-in page to send a signed-out visitor to, from the page they were trying to open.
export const loginPathFor = (pathname = '') => (pathname.startsWith('/rider') ? '/login/rider' : pathname.startsWith('/admin') ? '/login/admin' : pathname.startsWith('/club') || pathname === '/start' ? '/login/club' : '/login');

// Where to send someone after they sign in.
export function homeFor({ user, clubs, rider }) {
  if (!user) return '/login';
  if (user.isAdmin) return '/admin';
  if (rider) return '/rider';
  if (clubs?.length) return '/club/' + clubs[0].id;
  return '/me';
}
