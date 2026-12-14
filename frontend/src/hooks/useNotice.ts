import { useCallback, useEffect, useRef, useState } from 'react';

/** A single toast message that can clear itself after a few seconds. */
export function useNotice() {
  const [notice, setNotice] = useState('');
  const timer = useRef<number | undefined>(undefined);

  const flash = useCallback((message: string, duration = 3500) => {
    window.clearTimeout(timer.current);
    setNotice(message);
    timer.current = window.setTimeout(() => setNotice(''), duration);
  }, []);

  const clear = useCallback(() => {
    window.clearTimeout(timer.current);
    setNotice('');
  }, []);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  return { notice, flash, clear };
}
