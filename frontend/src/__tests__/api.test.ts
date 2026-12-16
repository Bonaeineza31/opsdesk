import { afterEach, describe, expect, it, vi } from 'vitest';
import { getCurrentUser, getTickets, mapApiTicket, updateUserProfile } from '../services';
import type { ApiUser } from '../models';

const employee: ApiUser = {
  id: 7,
  name: 'Demo Employee',
  email: 'employee@acmobility.test',
  role: 'employee',
  department: 'Operations',
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('OpsDesk API adapter', () => {
  it('maps API ticket fields and IDs for the frontend', () => {
    const ticket = mapApiTicket(
      {
        id: 12,
        title: 'Sample issue',
        description: 'Dummy details',
        department: 'Fleet',
        priority: 'high',
        status: 'in_progress',
        created_by: 7,
        assigned_to: 8,
        created_at: '2026-12-10T09:00:00.000Z',
      },
      employee,
      [
        employee,
        {
          id: 8,
          name: 'Demo Support',
          email: 'support@acmobility.test',
          role: 'support_staff',
          department: 'IT',
        },
      ],
    );

    expect(ticket).toMatchObject({
      id: 'OPS-0012',
      recordId: 12,
      createdById: 7,
      createdBy: 'Demo Employee',
      assignee: 'Demo Support',
      status: 'in_progress',
    });
  });

  it('sends bearer tokens and requests a safe assignee list for employees', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({ user: employee }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ tickets: [] }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ users: [] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    await getCurrentUser('test-token');
    await getTickets('test-token', employee);

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      '/api/auth/me',
      expect.objectContaining({ headers: { Authorization: 'Bearer test-token' } }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      3,
      '/api/users/assignees',
      expect.objectContaining({ headers: { Authorization: 'Bearer test-token' } }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('loads the staff directory to show ticket creator and assignee names', async () => {
    const support: ApiUser = {
      id: 8,
      name: 'Demo Support',
      email: 'support@acmobility.test',
      role: 'support_staff',
      department: 'IT',
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(new Response(JSON.stringify({
        tickets: [{
          id: 4,
          title: 'Printer issue',
          description: 'Sample',
          department: 'HR',
          priority: 'medium',
          status: 'open',
          created_by: 7,
          assigned_to: 8,
          created_at: '2026-12-10T09:00:00.000Z',
        }],
      }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ users: [employee, support] }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const tickets = await getTickets('staff-token', support);

    expect(tickets[0]).toMatchObject({
      id: 'OPS-0004',
      createdBy: 'Demo Employee',
      assignee: 'Demo Support',
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('surfaces API errors instead of hiding them', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: 'Invalid email or password' }), { status: 401 }),
      ),
    );

    await expect(getCurrentUser('bad-token')).rejects.toThrow('Invalid email or password');
  });

  it('explains when the backend is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('Bad Gateway', { status: 502 })),
    );

    await expect(getCurrentUser('test-token')).rejects.toThrow(
      'The OpsDesk API is unavailable (HTTP 502). Check that the backend is running.',
    );
  });

  it('updates the authenticated user profile through the API', async () => {
    const updatedUser = { ...employee, name: 'Updated Employee', department: 'Finance' };
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ user: updatedUser }), { status: 200 }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(updateUserProfile('test-token', {
      name: 'Updated Employee',
      department: 'Finance',
    })).resolves.toEqual(updatedUser);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/users/me',
      expect.objectContaining({
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer test-token',
        },
        body: JSON.stringify({ name: 'Updated Employee', department: 'Finance' }),
      }),
    );
  });
});
