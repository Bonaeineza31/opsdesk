import type { PageId } from './pages';

/** The URL each page lives at, so refresh and the Back button behave like a normal site. */
const PATHS: Record<PageId, string> = {
  Overview: '/',
  Tickets: '/tickets',
  'All tickets': '/all-tickets',
  'Assigned to me': '/assigned-to-me',
  'Knowledge base': '/knowledge-base',
  Activity: '/activity',
  Settings: '/settings',
  Users: '/users',
  Departments: '/departments',
};

export const LOGIN_PATH = '/login';

export function pathFor(page: PageId): string {
  return PATHS[page];
}

export function pageFromPath(pathname: string): PageId | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const match = (Object.keys(PATHS) as PageId[]).find((id) => PATHS[id] === clean);
  return match ?? null;
}

/** Every ticket has its own shareable URL. */
export function ticketPath(ticketId: string | number): string {
  return `/tickets/${ticketId}`;
}

export function ticketIdFromPath(pathname: string): string | null {
  return /^\/tickets\/(\d+)\/?$/.exec(pathname)?.[1] ?? null;
}

/** Where to send someone who is not signed in, remembering where they were headed. */
export function loginUrl(next: string): string {
  return next && next !== '/' ? `${LOGIN_PATH}?next=${encodeURIComponent(next)}` : LOGIN_PATH;
}

/** The `next` target from a login URL, only if it is a path inside this app. */
export function nextFromSearch(search: string): string | null {
  const next = new URLSearchParams(search).get('next');
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return null;
  if (next === LOGIN_PATH || next.startsWith(`${LOGIN_PATH}?`)) return null;
  return next;
}
