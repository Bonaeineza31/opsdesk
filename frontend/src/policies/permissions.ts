import type { UserRole } from '../models';

export type Permission =
  | 'ticket:create'
  | 'ticket:viewAll'
  | 'ticket:resolve'
  | 'ticket:edit'
  | 'ticket:delete'
  | 'ticket:assign'
  | 'activity:create'
  | 'activity:manage'
  | 'user:manage'
  | 'department:create'
  | 'dashboard:view';

/**
 * Who can do what.
 * - employee:      create tickets and read their own.
 * - support_staff: read every request, assign them, create tickets / activity notes and
 *                  resolve requests (no edit / delete).
 * - admin:         full control of tickets, users and departments.
 */
const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  employee: ['ticket:create'],
  support_staff: ['ticket:create', 'ticket:viewAll', 'ticket:resolve', 'ticket:assign', 'dashboard:view', 'activity:create'],
  admin: [
    'ticket:create',
    'ticket:viewAll',
    'ticket:resolve',
    'ticket:edit',
    'ticket:delete',
    'ticket:assign',
    'activity:create',
    'activity:manage',
    'user:manage',
    'department:create',
    'dashboard:view',
  ],
};

export function can(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
