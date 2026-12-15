import { useCallback, useEffect, useRef, useState } from 'react';
import { createDepartment, deleteDepartment, listDepartments, renameDepartment } from '../services';
import { errorMessage } from '../utils';

/**
 * The departments admins have created. This is the only source – there is no built-in list –
 * so forms show exactly what is stored on the server.
 */
export function useDepartments(token?: string) {
  const [departments, setDepartments] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const latestRequest = useRef(0);

  const reload = useCallback(async () => {
    // Only the newest request may update state, so an older (e.g. signed-out) answer can't overwrite it.
    const requestId = ++latestRequest.current;
    setIsLoading(true);
    setError('');
    try {
      const list = await listDepartments(token);
      if (requestId === latestRequest.current) setDepartments(list);
    } catch (loadError) {
      if (requestId === latestRequest.current) setError(errorMessage(loadError));
    } finally {
      if (requestId === latestRequest.current) setIsLoading(false);
    }
  }, [token]);

  useEffect(() => { void reload(); }, [reload]);

  // Pick up departments added or renamed elsewhere when the user returns to this tab.
  useEffect(() => {
    const refresh = () => { if (document.visibilityState === 'visible') void reload(); };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [reload]);

  const addDepartment = useCallback(async (token: string, name: string) => {
    latestRequest.current += 1;
    setDepartments(await createDepartment(token, name));
  }, []);

  const editDepartment = useCallback(async (token: string, name: string, newName: string) => {
    latestRequest.current += 1;
    setDepartments(await renameDepartment(token, name, newName));
  }, []);

  const removeDepartment = useCallback(async (token: string, name: string) => {
    latestRequest.current += 1;
    setDepartments(await deleteDepartment(token, name));
  }, []);

  return { departments, isLoading, error, reload, addDepartment, editDepartment, removeDepartment };
}
