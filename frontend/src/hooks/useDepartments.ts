import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_DEPARTMENTS } from '../models';
import { createDepartment, listDepartments } from '../services';

/** The list of departments shown in forms. Falls back to the defaults if the API can't be reached. */
export function useDepartments() {
  const [departments, setDepartments] = useState<string[]>(DEFAULT_DEPARTMENTS);

  useEffect(() => {
    let cancelled = false;
    listDepartments()
      .then((names) => { if (!cancelled && names.length) setDepartments(names); })
      .catch(() => undefined);
    return () => { cancelled = true; };
  }, []);

  const addDepartment = useCallback(async (token: string, name: string) => {
    const next = await createDepartment(token, name);
    setDepartments(next);
  }, []);

  return { departments, addDepartment };
}
