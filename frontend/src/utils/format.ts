import type { ApiUser } from '../models';

export function formatDate(date: string): string {
  return new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' }).format(new Date(date));
}

export function formatDateTime(date: string): string {
  return new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(date));
}

export function formatTicketId(id: string): string {
  if (/^OPS-/i.test(id)) return id;
  return `OPS-${id.padStart(4, '0')}`;
}

export function userInitials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();
}

export function roleLabel(role: ApiUser['role']): string {
  return role === 'support_staff' ? 'Support staff' : role[0].toUpperCase() + role.slice(1);
}

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}
