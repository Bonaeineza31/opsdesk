export type UserRole = 'employee' | 'support_staff' | 'admin';

export interface ApiUser {
  id: number | string;
  name: string;
  email: string;
  role: UserRole;
  department: string;
  created_at?: string;
}

export type Assignee = Pick<ApiUser, 'id' | 'name' | 'role' | 'department'>;

export interface UserInput {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  department: string;
}

export type UserUpdate = Partial<Omit<UserInput, 'password'>> & { password?: string };

export interface AuthenticatedSession {
  token: string;
  user: ApiUser;
}
