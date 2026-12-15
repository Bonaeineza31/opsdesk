import { useCallback, useEffect, useState } from 'react';
import { getCurrentUser } from '../services';
import { SESSION_EXPIRED_EVENT } from '../services/http';
import type { ApiUser, AuthenticatedSession } from '../models';
import { errorMessage } from '../utils';

const TOKEN_KEY = 'opsdesk_token';

/** Owns authentication: restoring a saved session, signing in and out. */
export function useSession() {
  const [session, setSession] = useState<AuthenticatedSession | null>(null);
  const [isBooting, setIsBooting] = useState(true);
  const [authError, setAuthError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const restore = async () => {
      const token = window.localStorage.getItem(TOKEN_KEY);
      if (!token) {
        setIsBooting(false);
        return;
      }
      try {
        const user = await getCurrentUser(token);
        if (!cancelled) setSession({ token, user });
      } catch (error) {
        window.localStorage.removeItem(TOKEN_KEY);
        if (!cancelled) setAuthError(errorMessage(error));
      } finally {
        if (!cancelled) setIsBooting(false);
      }
    };
    void restore();
    return () => { cancelled = true; };
  }, []);

  // Any API call answered with 401 means the session is over: go back to the login screen.
  useEffect(() => {
    const onExpired = () => {
      if (!window.localStorage.getItem(TOKEN_KEY)) return;
      window.localStorage.removeItem(TOKEN_KEY);
      setSession(null);
      setAuthError('Your session has expired. Please sign in again.');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  const signIn = useCallback((next: AuthenticatedSession) => {
    window.localStorage.setItem(TOKEN_KEY, next.token);
    setSession(next);
    setAuthError('');
  }, []);

  const signOut = useCallback(() => {
    window.localStorage.removeItem(TOKEN_KEY);
    setSession(null);
  }, []);

  const replaceUser = useCallback((user: ApiUser) => {
    setSession((current) => (current ? { ...current, user } : current));
  }, []);

  const clearAuthError = useCallback(() => setAuthError(''), []);

  return { session, isBooting, authError, clearAuthError, signIn, signOut, replaceUser };
}
