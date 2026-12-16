import type { ActivityEntry, ApiTicket, ApiUser, Assignee, Ticket, TicketComment, TicketInput, TicketUpdate } from '../models';
import { formatTicketId } from '../utils/format';
import { request } from './http';

export function mapApiTicket(ticket: ApiTicket, currentUser: Pick<ApiUser, 'id' | 'name'>, users: Assignee[] = []): Ticket {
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
    assigneeId: ticket.assigned_to,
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

/** Employees get tickets they created or are assigned; staff see every request. */
export async function getTickets(token: string, user: ApiUser): Promise<Ticket[]> {
  const [ticketResult, users] = await Promise.all([
    request<{ tickets: ApiTicket[] }>('/api/tickets', { token }),
    user.role === 'employee'
      ? getAssignees(token)
      : request<{ users: ApiUser[] }>('/api/users', { token }).then((result) => result.users),
  ]);
  return ticketResult.tickets.map((ticket) => mapApiTicket(ticket, user, users));
}

export async function createTicket(token: string, user: ApiUser, input: TicketInput, people: Assignee[] = []): Promise<Ticket> {
  const result = await request<{ ticket: ApiTicket }>('/api/tickets', {
    token,
    method: 'POST',
    body: input,
  });
  return mapApiTicket(result.ticket, user, [user, ...people]);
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

/** Minimal assignee profiles, available to all authenticated users. */
export async function getAssignees(token: string): Promise<Assignee[]> {
  const result = await request<{ users: Assignee[] }>('/api/users/assignees', { token });
  return result.users;
}

/** Support staff and admins may reassign a ticket to any user. */
export async function assignTicket(token: string, current: Ticket, assignee: Assignee): Promise<Ticket> {
  const result = await request<{ ticket: ApiTicket }>(`/api/tickets/${current.recordId}/assign`, {
    token,
    method: 'PATCH',
    body: { assigned_to: assignee.id },
  });
  const updated = mapApiTicket(result.ticket, assignee, [assignee]);
  return { ...updated, createdBy: current.createdBy };
}

/** The change history of one ticket (employees can read it for their own tickets). */
export async function getTicketHistory(token: string, ticket: Ticket): Promise<ActivityEntry[]> {
  const result = await request<{ activity: ActivityEntry[] }>(`/api/tickets/${ticket.recordId}/activity`, { token });
  return result.activity;
}

export async function listComments(token: string, ticket: Ticket): Promise<TicketComment[]> {
  const result = await request<{ comments: TicketComment[] }>(`/api/tickets/${ticket.recordId}/comments`, { token });
  return result.comments;
}

export async function addComment(token: string, ticket: Ticket, body: string): Promise<TicketComment> {
  const result = await request<{ comment: TicketComment }>(`/api/tickets/${ticket.recordId}/comments`, {
    token,
    method: 'POST',
    body: { body },
  });
  return result.comment;
}

/** One ticket by id, for links opened directly (employees only get their own). */
export async function getTicket(token: string, user: ApiUser, id: string | number): Promise<Ticket> {
  const result = await request<{ ticket: ApiTicket }>(`/api/tickets/${id}`, { token });
  return mapApiTicket(result.ticket, user, [user]);
}
