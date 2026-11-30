import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokens, setAuthFailureHandler } from '../api/client.js';

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export const homeFor = (role) => ({ donor: '/donor', hospital: '/hospital', admin: '/admin' })[role] || '/login';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [donor, setDonor] = useState(null); // donor profile (only for role "donor")
  const [loading, setLoading] = useState(true);

  const reset = useCallback(() => {
    tokens.clear();
    setUser(null);
    setDonor(null);
  }, []);

  // If a token refresh fails, the API client tells us to sign the user out
  useEffect(() => {
    setAuthFailureHandler(reset);
  }, [reset]);

  // Restore the session on page load
  useEffect(() => {
    let active = true;

    const restore = async () => {
      if (!tokens.access && !tokens.refresh) {
        setLoading(false);
        return;
      }
      try {
        const data = await api('/auth/me');
        if (active) {
          setUser(data.user);
          setDonor(data.donor || null);
        }
      } catch {
        if (active) reset();
      } finally {
        if (active) setLoading(false);
      }
    };

    restore();
    return () => {
      active = false;
    };
  }, [reset]);

  const startSession = (data) => {
    tokens.set(data);
    setUser(data.user);
    setDonor(data.donor || null);
    return data.user;
  };

  const login = async (email, password) =>
    startSession(await api('/auth/login', { method: 'POST', body: { email, password }, auth: false }));

  const register = async (form) =>
    startSession(await api('/auth/register', { method: 'POST', body: form, auth: false }));

  const logout = async () => {
    await api('/auth/logout', { method: 'POST', body: { refreshToken: tokens.refresh }, auth: false }).catch(
      () => {}
    );
    reset();
  };

  const value = useMemo(
    () => ({ user, donor, setDonor, loading, login, register, logout }),
    // login/register/logout only use stable setters, so they are safe to omit
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [user, donor, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
