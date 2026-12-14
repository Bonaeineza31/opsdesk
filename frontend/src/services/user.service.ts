import type { ApiUser, UserInput, UserUpdate } from '../models';
import { request } from './http';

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

// Admin-only user management ------------------------------------------------

export async function listUsers(token: string): Promise<ApiUser[]> {
  const result = await request<{ users: ApiUser[] }>('/api/users', { token });
  return result.users;
}

export async function createUser(token: string, input: UserInput): Promise<ApiUser> {
  const result = await request<{ user: ApiUser }>('/api/users', { token, method: 'POST', body: input });
  return result.user;
}

export async function updateUser(token: string, id: number | string, input: UserUpdate): Promise<ApiUser> {
  const result = await request<{ user: ApiUser }>(`/api/users/${id}`, { token, method: 'PATCH', body: input });
  return result.user;
}

export async function deleteUser(token: string, id: number | string): Promise<void> {
  await request<{ message: string }>(`/api/users/${id}`, { token, method: 'DELETE' });
}
