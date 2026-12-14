import { request } from './http';

export async function listDepartments(): Promise<string[]> {
  const result = await request<{ departments: string[] }>('/api/departments');
  return result.departments;
}

/** Admin only. Returns the refreshed list. */
export async function createDepartment(token: string, name: string): Promise<string[]> {
  const result = await request<{ departments: string[] }>('/api/departments', {
    token,
    method: 'POST',
    body: { name },
  });
  return result.departments;
}

/** Admin only. Returns the refreshed list. */
export async function deleteDepartment(token: string, name: string): Promise<string[]> {
  const result = await request<{ departments: string[] }>(`/api/departments/${encodeURIComponent(name)}`, {
    token,
    method: 'DELETE',
  });
  return result.departments;
}
