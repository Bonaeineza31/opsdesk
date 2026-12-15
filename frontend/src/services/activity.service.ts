import type { ActivityEntry, ActivityInput, ActivityType } from '../models';
import { request } from './http';

export async function listActivity(token: string, limit = 100): Promise<ActivityEntry[]> {
  const result = await request<{ activity: ActivityEntry[] }>(`/api/activity?limit=${limit}`, { token });
  return result.activity;
}

/** Support staff and admins. */
export async function createActivity(token: string, input: ActivityInput): Promise<ActivityEntry> {
  const result = await request<{ activity: ActivityEntry }>('/api/activity', { token, method: 'POST', body: input });
  return result.activity;
}

/** Admin only. */
export async function updateActivity(
  token: string,
  id: number | string,
  input: { type?: ActivityType; details?: Record<string, unknown> },
): Promise<ActivityEntry> {
  const result = await request<{ activity: ActivityEntry }>(`/api/activity/${id}`, { token, method: 'PATCH', body: input });
  return result.activity;
}

/** Admin only. */
export async function deleteActivity(token: string, id: number | string): Promise<void> {
  await request<{ message: string }>(`/api/activity/${id}`, { token, method: 'DELETE' });
}
