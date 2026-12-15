import type { DashboardSummary } from '../models';
import { request } from './http';

export function getDashboardSummary(token: string): Promise<DashboardSummary> {
  return request<DashboardSummary>('/api/dashboard/summary', { token });
}
