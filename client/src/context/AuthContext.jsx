import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { authApi } from '../api/auth.api.js';
import { logoutEverywhere, setAccessToken, subscribeToLogout } from '../api/http.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState({ status: 'loading', user: null, error: null });
  const generation = useRef(0);

  const restore = useCallback(async (isActive, retryRef) => {
    const attemptGeneration = generation.current;
    try {
      await authApi.refresh();
      const { user } = await authApi.me();
      if (isActive() && attemptGeneration === generation.current) {
        setAuth({ status: 'authenticated', user, error: null });
      }
    } catch (error) {
      if (!isActive() || attemptGeneration !== generation.current) return;
      if (error.status === 401) {
        setAccessToken(null);
        setAuth({ status: 'anonymous', user: null, error: null });
      } else if (error.status === 503 || !error.status) {
        setAuth({
          status: 'loading',
          user: null,
          error: 'The service is temporarily unavailable. Retrying your session…',
        });
        retryRef.current = window.setTimeout(() => restore(isActive, retryRef), 2500);
      } else {
        setAuth({ status: 'error', user: null, error: error.message });
      }
    }
  }, []);

  useEffect(() => {
    let active = true;
    const retryRef = { current: null };
    const unsubscribe = subscribeToLogout(() => {
      generation.current += 1;
      setAuth({ status: 'anonymous', user: null, error: null });
    });
    void restore(() => active, retryRef);

    return () => {
      active = false;
      if (retryRef.current) window.clearTimeout(retryRef.current);
      unsubscribe();
    };
  }, [restore]);

  const register = useCallback(async (details) => {
    const result = await authApi.register(details);
    generation.current += 1;
    setAccessToken(result.accessToken);
    setAuth({ status: 'authenticated', user: result.user, error: null });
    return result;
  }, []);

  const login = useCallback(async (details) => {
    const result = await authApi.login(details);
    generation.current += 1;
    setAccessToken(result.accessToken);
    setAuth({ status: 'authenticated', user: result.user, error: null });
    return result;
  }, []);

  const logout = useCallback(async () => {
    generation.current += 1;
    logoutEverywhere();
    try {
      await authApi.logout();
    } catch {
      // Local state is cleared even if the server cannot be reached.
    }
  }, []);

  const value = useMemo(() => ({ ...auth, register, login, logout }), [auth, register, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used inside AuthProvider');
  return value;
}
