import { request } from './http';

interface ApiDepartment {
  id: number;
  name: string;
}

async function fetchDepartments(): Promise<ApiDepartment[]> {
  const result = await request<{ departments: ApiDepartment[] }>('/api/departments');
  return result.departments;
}

/** Department names, as stored by admins. */
export async function listDepartments(): Promise<string[]> {
  return (await fetchDepartments()).map((department) => department.name);
}

/** Admin only. Returns the refreshed list of names. */
export async function createDepartment(token: string, name: string): Promise<string[]> {
  await request('/api/departments', { token, method: 'POST', body: { name } });
  return listDepartments();
}

/** Admin only. Returns the refreshed list of names. */
export async function deleteDepartment(token: string, name: string): Promise<string[]> {
  const match = (await fetchDepartments()).find((department) => department.name === name);
  if (match) {
    await request(`/api/departments/${match.id}`, { token, method: 'DELETE' });
  }
  return listDepartments();
}
