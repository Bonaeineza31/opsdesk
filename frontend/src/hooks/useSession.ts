import { useCallback, useEffect, useState } from 'react';
import { getCurrentUser } from '../services';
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
