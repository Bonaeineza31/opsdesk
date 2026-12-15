import { useEffect, useState } from 'react';
import type { ApiUser } from '../models';
import { getAssignees } from '../services';

/** Support staff and admins a ticket can be assigned to. Only loaded when the user may assign. */
export function useAssignees(token: string | undefined, enabled: boolean) {
  const [assignees, setAssignees] = useState<ApiUser[]>([]);

  useEffect(() => {
    if (!token || !enabled) {
      setAssignees([]);
      return undefined;
    }
    let cancelled = false;
    getAssignees(token)
      .then((list) => { if (!cancelled) setAssignees(list); })
      .catch(() => { if (!cancelled) setAssignees([]); });
    return () => { cancelled = true; };
  }, [token, enabled]);

  return assignees;
}
