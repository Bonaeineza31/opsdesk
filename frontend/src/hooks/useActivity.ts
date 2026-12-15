import { useCallback, useEffect, useState } from 'react';
import type { ActivityEntry, ActivityInput, ActivityType } from '../models';
import { createActivity, deleteActivity, listActivity, updateActivity } from '../services';
import { errorMessage } from '../utils';

/** Activity log from the `ticket_activity` table, with create / update / delete. */
export function useActivity(token: string) {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError('');
    try {
      setEntries(await listActivity(token));
    } catch (loadError) {
      setError(errorMessage(loadError));
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  useEffect(() => { void reload(); }, [reload]);

  async function add(input: ActivityInput) {
    const created = await createActivity(token, input);
    setEntries((current) => [created, ...current]);
    return created;
  }

  async function edit(id: number | string, input: { type?: ActivityType; details?: Record<string, unknown> }) {
    const updated = await updateActivity(token, id, input);
    setEntries((current) => current.map((entry) => (String(entry.id) === String(id) ? updated : entry)));
    return updated;
  }

  async function remove(id: number | string) {
    await deleteActivity(token, id);
    setEntries((current) => current.filter((entry) => String(entry.id) !== String(id)));
  }

  return { entries, isLoading, error, reload, add, edit, remove };
}
