import { useCallback, useEffect, useState } from 'react';
import { createDepartment, deleteDepartment, listDepartments } from '../services';
import { errorMessage } from '../utils';

/**
 * The departments admins have created. This is the only source – there is no built-in list –
 * so forms show exactly what is stored on the server.
 */
export function useDepartments(token?: string) {
  const [departments, setDepartments] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      setDepartments(await listDepartments(token));
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => { void reload(); }, [reload]);

  const addDepartment = useCallback(async (token: string, name: string) => {
    setDepartments(await createDepartment(token, name));
  }, []);

  const removeDepartment = useCallback(async (token: string, name: string) => {
    setDepartments(await deleteDepartment(token, name));
  }, []);

  return { departments, isLoading, error, reload, addDepartment, removeDepartment };
}
