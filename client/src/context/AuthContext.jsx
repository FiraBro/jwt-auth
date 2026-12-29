import { createContext, useContext, useMemo, useState } from 'react';
import { authApi } from '../api/auth.api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    try { return JSON.parse(localStorage.getItem('jwt-auth-session')) ?? null; }
    catch { return null; }
  });

  async function register(details) {
    const nextSession = await authApi.register(details);
    setSession(nextSession);
    localStorage.setItem('jwt-auth-session', JSON.stringify(nextSession));
    return nextSession;
  }

  function logout() {
    localStorage.removeItem('jwt-auth-session');
    setSession(null);
  }

  const value = useMemo(() => ({ session, register, logout }), [session]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
