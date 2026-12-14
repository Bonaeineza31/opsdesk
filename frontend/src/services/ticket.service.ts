import type { ApiTicket, ApiUser, Ticket, TicketInput, TicketUpdate } from '../models';
import { formatTicketId } from '../utils/format';
import { request } from './http';

export function mapApiTicket(ticket: ApiTicket, currentUser: ApiUser, users: ApiUser[] = []): Ticket {
  const userById = new Map(users.map((user) => [String(user.id), user.name]));
  const createdBy =
    userById.get(String(ticket.created_by)) ??
    (String(ticket.created_by) === String(currentUser.id) ? currentUser.name : 'OpsDesk user');
  const assignee = ticket.assigned_to === null
    ? null
    : userById.get(String(ticket.assigned_to)) ?? 'Support team';

  return {
    id: formatTicketId(String(ticket.id)),
    recordId: ticket.id,
    createdById: ticket.created_by,
    title: ticket.title,
    description: ticket.description,
    department: ticket.department,
    priority: ticket.priority,
    status: ticket.status,
    createdBy,
    assignee,
    createdAt: ticket.created_at,
    updatedAt: ticket.updated_at,
  };
}

/** Employees get their own tickets; support staff and admins get every request. */
export async function getTickets(token: string, user: ApiUser): Promise<Ticket[]> {
  const [ticketResult, users] = await Promise.all([
    request<{ tickets: ApiTicket[] }>('/api/tickets', { token }),
    user.role === 'employee'
      ? Promise.resolve([])
      : request<{ users: ApiUser[] }>('/api/users', { token }).then((result) => result.users),
  ]);
  return ticketResult.tickets.map((ticket) => mapApiTicket(ticket, user, users));
}

export async function createTicket(token: string, user: ApiUser, input: TicketInput): Promise<Ticket> {
  const result = await request<{ ticket: ApiTicket }>('/api/tickets', {
    token,
    method: 'POST',
    body: input,
  });
  return mapApiTicket(result.ticket, user, [user]);
}

/** Admin only. */
export async function updateTicket(
  token: string,
  current: Ticket,
  updates: TicketUpdate,
  user: ApiUser,
): Promise<Ticket> {
  const result = await request<{ ticket: ApiTicket }>(`/api/tickets/${current.recordId}`, {
    token,
    method: 'PATCH',
    body: updates,
  });
  // Keep the names we already resolved for the creator and assignee.
  const updated = mapApiTicket(result.ticket, user, [user]);
  return { ...updated, createdBy: current.createdBy, assignee: current.assignee };
}

/** Admin only. */
export async function deleteTicket(token: string, ticket: Ticket): Promise<void> {
  await request<{ message: string }>(`/api/tickets/${ticket.recordId}`, { token, method: 'DELETE' });
}
