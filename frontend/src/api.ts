import { formatTicketId, type Priority, type Ticket, type TicketStatus } from './data';

export type UserRole = 'employee' | 'support_staff' | 'admin';

export interface ApiUser {
  id: number | string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  created_at?: string;
}

export interface ApiTicket {
  id: number | string;
  title: string;
  description: string;
  department: string;
  priority: Priority;
  status: TicketStatus;
  created_by: number | string;
  assigned_to: number | string | null;
  created_at: string;
  updated_at?: string;
}

export interface DashboardSummary {
  total_tickets: number;
  unresolved_tickets: number;
  resolved_tickets: number;
  by_status: Record<TicketStatus, number>;
  by_priority: Record<Priority, number>;
  by_department: Record<string, number>;
}

export interface AuthenticatedSession {
  token: string;
  user: ApiUser;
}

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

async function request<T>(
  path: string,
  options: { token?: string; method?: string; body?: unknown } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) headers['Content-Type'] = 'application/json';
  if (options.token) headers.Authorization = `Bearer ${options.token}`;

  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
  } catch {
    throw new Error('Unable to reach the OpsDesk API. Start the backend and check the API connection.');
  }
  const text = await response.text();
  let payload: unknown;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = undefined;
    }
  }

  if (!response.ok) {
    if (response.status >= 502) {
      throw new Error(`The OpsDesk API is unavailable (HTTP ${response.status}). Check that the backend is running.`);
    }
    const message =
      typeof payload === 'object' &&
      payload !== null &&
      'error' in payload &&
      typeof payload.error === 'string'
        ? payload.error
        : `Request failed with status ${response.status}`;
    throw new Error(message);
  }

  return payload as T;
}

export async function login(email: string, password: string): Promise<AuthenticatedSession> {
  return request<AuthenticatedSession>('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });
}

export async function registerEmployee(input: {
  name: string;
  email: string;
  password: string;
  department: string;
}): Promise<ApiUser> {
  const result = await request<{ user: ApiUser }>('/api/auth/register', {
    method: 'POST',
    body: input,
  });
  return result.user;
}

export async function getCurrentUser(token: string): Promise<ApiUser> {
  const result = await request<{ user: ApiUser }>('/api/auth/me', { token });
  return result.user;
}

export async function getTickets(token: string, user: ApiUser): Promise<Ticket[]> {
  const [ticketResult, users] = await Promise.all([
    request<{ tickets: ApiTicket[] }>('/api/tickets', { token }),
    user.role === 'employee'
      ? Promise.resolve([])
      : request<{ users: ApiUser[] }>('/api/users', { token }).then((result) => result.users),
  ]);
  return ticketResult.tickets.map((ticket) => mapApiTicket(ticket, user, users));
}

export async function createTicket(
  token: string,
  user: ApiUser,
  input: { title: string; description: string; department: string; priority: Priority },
): Promise<Ticket> {
  const result = await request<{ ticket: ApiTicket }>('/api/tickets', {
    token,
    method: 'POST',
    body: input,
  });
  return mapApiTicket(result.ticket, user, [user]);
}

export async function getDashboardSummary(token: string): Promise<DashboardSummary> {
  return request<DashboardSummary>('/api/dashboard/summary', { token });
}

export async function updateUserProfile(
  token: string,
  input: { name: string; department: string },
): Promise<ApiUser> {
  const result = await request<{ user: ApiUser }>('/api/users/me', {
    token,
    method: 'PATCH',
    body: input,
  });
  return result.user;
}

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
