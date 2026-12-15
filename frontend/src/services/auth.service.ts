import type { ApiUser, AuthenticatedSession } from '../models';
import { request } from './http';

export function login(email: string, password: string): Promise<AuthenticatedSession> {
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
