import { useCallback, useEffect, useState } from 'react';
import type { ApiUser, UserInput, UserUpdate } from '../models';
import { createUser, deleteUser, listUsers, updateUser } from '../services';
import { errorMessage } from '../utils';

/** Admin-only user management state (list + create / update / delete). */
export function useUsers(token: string) {
  const [users, setUsers] = useState<ApiUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      setUsers(await listUsers(token));
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => { void reload(); }, [reload]);

  async function add(input: UserInput) {
    const created = await createUser(token, input);
    setUsers((current) => [...current, created]);
    return created;
  }

  async function edit(id: number | string, input: UserUpdate) {
    const updated = await updateUser(token, id, input);
    setUsers((current) => current.map((user) => (String(user.id) === String(id) ? updated : user)));
    return updated;
  }

  async function remove(id: number | string) {
    await deleteUser(token, id);
    setUsers((current) => current.filter((user) => String(user.id) !== String(id)));
  }

  return { users, isLoading, error, reload, add, edit, remove };
}
