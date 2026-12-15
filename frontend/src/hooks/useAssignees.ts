import { useEffect, useState } from 'react';
import type { Assignee } from '../models';
import { getAssignees } from '../services';
import { errorMessage } from '../utils';

/** Users who can be assigned to a ticket, available to every signed-in role. */
export function useAssignees(token: string | undefined, enabled: boolean) {
  const [assignees, setAssignees] = useState<Assignee[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!token || !enabled) {
      setAssignees([]);
      setError('');
      setIsLoading(false);
      return undefined;
    }
    let cancelled = false;
    setIsLoading(true);
    setError('');
    getAssignees(token)
      .then((list) => { if (!cancelled) setAssignees(list); })
      .catch((loadError) => {
        if (cancelled) return;
        setAssignees([]);
        setError(errorMessage(loadError));
      })
      .finally(() => { if (!cancelled) setIsLoading(false); });
    return () => { cancelled = true; };
  }, [token, enabled]);

  return { assignees, error, isLoading };
}
