import { useCallback, useEffect, useRef, useState } from 'react';
import { pageFromPath, pathFor } from '../routes/paths';
import type { PageId } from '../routes/pages';

interface HistoryState {
  opsdeskPage?: PageId;
  opsdeskGuard?: boolean;
}

/**
 * Keeps the active page in sync with the browser history.
 *
 * While signed in:
 *  - every page has its own URL, so Back/Forward move between OpsDesk pages;
 *  - a guard entry sits under the first page, so pressing Back on it keeps you in the app
 *    instead of sending you to the site you came from;
 *  - if the browser restores the page from its back/forward cache, we reload so the
 *    session is checked again (important after signing out).
 */
export function usePageRouting(isSignedIn: boolean) {
  const [page, setPage] = useState<PageId>(() => pageFromPath(window.location.pathname) ?? 'Overview');
  const pageRef = useRef(page);

  const navigate = useCallback((next: PageId) => {
    pageRef.current = next;
    setPage(next);
    if (window.location.pathname !== pathFor(next)) {
      window.history.pushState({ opsdeskPage: next } satisfies HistoryState, '', pathFor(next));
    }
  }, []);

  /** Back to the start page and forget the current URL (used on sign-out). */
  const reset = useCallback(() => {
    pageRef.current = 'Overview';
    setPage('Overview');
    window.history.replaceState(null, '', '/');
  }, []);

  useEffect(() => {
    if (!isSignedIn) return undefined;

    const start = pageRef.current;
    window.history.replaceState({ opsdeskGuard: true } satisfies HistoryState, '', pathFor(start));
    window.history.pushState({ opsdeskPage: start } satisfies HistoryState, '', pathFor(start));

    const onPopState = (event: PopStateEvent) => {
      const state = event.state as HistoryState | null;
      if (state?.opsdeskPage) {
        pageRef.current = state.opsdeskPage;
        setPage(state.opsdeskPage);
        return;
      }
      // Reached the guard (or an entry we don't know): stay on the current page.
      const current = pageRef.current;
      window.history.pushState({ opsdeskPage: current } satisfies HistoryState, '', pathFor(current));
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };

    window.addEventListener('popstate', onPopState);
    window.addEventListener('pageshow', onPageShow);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pageshow', onPageShow);
    };
  }, [isSignedIn]);

  // Don't leave a stale route behind when the app unmounts.
  useEffect(() => () => window.history.replaceState(null, '', '/'), []);

  return { page, navigate, reset };
}
