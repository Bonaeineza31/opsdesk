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

export function pathFor(page: PageId): string {
  return PATHS[page];
}

export function pageFromPath(pathname: string): PageId | null {
  const clean = pathname.replace(/\/+$/, '') || '/';
  const match = (Object.keys(PATHS) as PageId[]).find((id) => PATHS[id] === clean);
  return match ?? null;
}
