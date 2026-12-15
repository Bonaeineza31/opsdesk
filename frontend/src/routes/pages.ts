import {
  Activity,
  BookOpen,
  ClipboardList,
  UserCheck,
  ListChecks,
  Building2,
  LayoutDashboard,
  Settings,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { UserRole } from '../models';
import { can, type Permission } from '../policies/permissions';

export type PageId =
  | 'Overview'
  | 'Tickets'
  | 'All tickets'
  | 'Assigned to me'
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
  /** When set, only these roles see the page. */
  roles?: readonly UserRole[];
}

export const PAGES: PageDefinition[] = [
  { id: 'Overview', icon: LayoutDashboard, section: 'workspace' },
  { id: 'Tickets', icon: ClipboardList, section: 'workspace', roles: ['employee'] },
  { id: 'All tickets', icon: ListChecks, section: 'workspace', permission: 'ticket:viewAll' },
  { id: 'Assigned to me', icon: UserCheck, section: 'workspace', permission: 'ticket:assign', roles: ['support_staff'] },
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
  return PAGES.filter(
    (page) => (!page.permission || can(role, page.permission)) && (!page.roles || page.roles.includes(role)),
  );
}

export function canOpenPage(role: UserRole, id: PageId): boolean {
  return pagesForRole(role).some((page) => page.id === id);
}

export function pageLabel(id: PageId, _role: UserRole): string {
  return id;
}
