import { useCallback, useEffect, useRef, useState } from 'react';
import {
  LOGIN_PATH,
  loginUrl,
  nextFromSearch,
  pageFromPath,
  pathFor,
  ticketIdFromPath,
  ticketPath,
} from '../routes/paths';
import type { PageId } from '../routes/pages';

interface Route {
  page: PageId;
  ticketId: string | null;
}

interface HistoryState {
  opsdeskPage?: PageId;
  opsdeskTicket?: string;
  opsdeskGuard?: boolean;
}

function routeFromPath(pathname: string): Route {
  const ticketId = ticketIdFromPath(pathname);
  if (ticketId) return { page: 'Tickets', ticketId };
  return { page: pageFromPath(pathname) ?? 'Overview', ticketId: null };
}

const urlFor = (route: Route) => (route.ticketId ? ticketPath(route.ticketId) : pathFor(route.page));
const stateFor = (route: Route): HistoryState => ({
  opsdeskPage: route.page,
  ...(route.ticketId ? { opsdeskTicket: route.ticketId } : {}),
});

/**
 * Keeps the active page and open ticket in sync with the browser URL and history.
 *
 * While signed in:
 *  - every page and every ticket has its own URL, so refresh, Back/Forward and shared links work;
 *  - a guard entry sits under the first page, so pressing Back on it keeps you in the app;
 *  - if the browser restores the page from its back/forward cache, we reload so the
 *    session is checked again (important after signing out).
 *
 * While signed out, any other URL is sent to /login?next=<that URL>, and after signing in
 * the user lands back on it (e.g. a shared ticket link).
 */
export function usePageRouting(isSignedIn: boolean, isReady = true) {
  const [route, setRoute] = useState<Route>(() => routeFromPath(window.location.pathname));
  const routeRef = useRef(route);
  /** True when the open ticket was pushed by this app, so closing it can simply go Back. */
  const ticketPushed = useRef(false);

  const apply = useCallback((next: Route) => {
    routeRef.current = next;
    setRoute(next);
  }, []);

  const navigate = useCallback((page: PageId) => {
    const next = { page, ticketId: null };
    apply(next);
    ticketPushed.current = false;
    if (window.location.pathname !== urlFor(next)) {
      window.history.pushState(stateFor(next), '', urlFor(next));
    }
  }, [apply]);

  const openTicket = useCallback((ticketId: string | number) => {
    const next = { page: routeRef.current.page, ticketId: String(ticketId) };
    apply(next);
    ticketPushed.current = true;
    window.history.pushState(stateFor(next), '', urlFor(next));
  }, [apply]);

  const closeTicket = useCallback(() => {
    if (!routeRef.current.ticketId) return;
    if (ticketPushed.current) {
      // Going Back removes the ticket entry and the popstate handler closes the drawer.
      ticketPushed.current = false;
      window.history.back();
      return;
    }
    const next = { page: routeRef.current.page, ticketId: null };
    apply(next);
    window.history.replaceState(stateFor(next), '', urlFor(next));
  }, [apply]);

  /** Back to the start page and forget the current URL (used on sign-out). */
  const reset = useCallback(() => {
    ticketPushed.current = false;
    apply({ page: 'Overview', ticketId: null });
    window.history.replaceState(null, '', '/');
  }, [apply]);

  // Signed out: protect every URL except the start page and /login.
  useEffect(() => {
    if (!isReady || isSignedIn) return undefined;
    const redirectToLogin = () => {
      const { pathname, search } = window.location;
      if (pathname === LOGIN_PATH || pathname === '/') return;
      window.history.replaceState(null, '', loginUrl(`${pathname}${search}`));
    };
    redirectToLogin();
    window.addEventListener('popstate', redirectToLogin);
    return () => window.removeEventListener('popstate', redirectToLogin);
  }, [isReady, isSignedIn]);

  useEffect(() => {
    if (!isSignedIn) return undefined;

    // Just signed in from /login: continue to where the user was headed.
    if (window.location.pathname === LOGIN_PATH) {
      const next = nextFromSearch(window.location.search);
      apply(next ? routeFromPath(new URL(next, window.location.origin).pathname) : { page: 'Overview', ticketId: null });
    }

    const start = routeRef.current;
    window.history.replaceState({ opsdeskGuard: true } satisfies HistoryState, '', urlFor(start));
    window.history.pushState(stateFor(start), '', urlFor(start));

    const onPopState = (event: PopStateEvent) => {
      const state = event.state as HistoryState | null;
      ticketPushed.current = false;
      if (state?.opsdeskPage) {
        apply({ page: state.opsdeskPage, ticketId: state.opsdeskTicket ?? null });
        return;
      }
      // Reached the guard (or an entry we don't know): stay on the current page.
      const current = routeRef.current;
      window.history.pushState(stateFor(current), '', urlFor(current));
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
  }, [isSignedIn, apply]);

  // Don't leave a stale route behind when the app unmounts.
  useEffect(() => () => window.history.replaceState(null, '', '/'), []);

  return { page: route.page, ticketId: route.ticketId, navigate, openTicket, closeTicket, reset };
}
