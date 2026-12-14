import {
  Activity,
  BookOpen,
  ClipboardList,
  Building2,
  LayoutDashboard,
  Settings,
  Ticket as TicketIcon,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { UserRole } from '../models';
import { can, type Permission } from '../policies/permissions';

export type PageId =
  | 'Overview'
  | 'Tickets'
  | 'My tickets'
  | 'Knowledge base'
  | 'Activity'
  | 'Settings'
  | 'Users'
  | 'Departments';

export type NavSection = 'workspace' | 'tools' | 'admin';

export interface PageDefinition {
  id: PageId;
  icon: LucideIcon;
  section: NavSection;
  /** When set, only roles holding this permission see the page. */
  permission?: Permission;
}

export const PAGES: PageDefinition[] = [
  { id: 'Overview', icon: LayoutDashboard, section: 'workspace' },
  { id: 'Tickets', icon: ClipboardList, section: 'workspace' },
  { id: 'My tickets', icon: TicketIcon, section: 'workspace' },
  { id: 'Knowledge base', icon: BookOpen, section: 'workspace' },
  { id: 'Activity', icon: Activity, section: 'tools' },
  { id: 'Settings', icon: Settings, section: 'tools' },
  { id: 'Users', icon: Users, section: 'admin', permission: 'user:manage' },
  { id: 'Departments', icon: Building2, section: 'admin', permission: 'department:create' },
];

export const SECTION_LABELS: Record<NavSection, { title: string; ariaLabel: string }> = {
  workspace: { title: 'WORKSPACE', ariaLabel: 'Main navigation' },
  tools: { title: 'YOUR TOOLS', ariaLabel: 'Tools' },
  admin: { title: 'ADMINISTRATION', ariaLabel: 'Administration' },
};

export function pagesForRole(role: UserRole): PageDefinition[] {
  return PAGES.filter((page) => !page.permission || can(role, page.permission));
}

export function canOpenPage(role: UserRole, id: PageId): boolean {
  return pagesForRole(role).some((page) => page.id === id);
}

/** Staff see every request, so the ticket page is named for them accordingly. */
export function pageLabel(id: PageId, role: UserRole): string {
  if (id === 'My tickets' && can(role, 'ticket:viewAll')) return 'All requests';
  return id;
}
