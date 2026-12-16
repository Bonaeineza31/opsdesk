import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import App from '../App';
import { loginUrl, nextFromSearch } from '../routes/paths';
import vercelJson from '../../vercel.json?raw';

const employee = { id: 1, name: 'Emma Employee', email: 'e@example.test', role: 'employee', department: 'IT' };
const ticket = {
  id: 7, title: 'VPN down', description: 'Cannot connect', department: 'IT', priority: 'high', status: 'open',
  created_by: 1, assigned_to: null, created_at: '2026-12-10T09:00:00.000Z', updated_at: '2026-12-10T09:00:00.000Z',
};

interface ApiOptions {
  /** Answer protected requests with 401, as an expired token would. */
  expired?: () => boolean;
  /** Tickets the list endpoint returns. */
  listed?: unknown[];
  singleStatus?: number;
}

function mockApi(options: ApiOptions = {}) {
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
  vi.stubGlobal('fetch', vi.fn().mockImplementation(async (input: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    if (input === '/api/auth/login' && method === 'POST') return json({ token: 'fresh-token', user: employee });
    if (input === '/api/departments') return json({ departments: [{ id: 1, name: 'IT' }] });
    const headers = init?.headers as Record<string, string> | undefined;
    if (headers?.Authorization && options.expired?.()) return json({ error: 'Invalid or expired token' }, 401);
    if (input === '/api/auth/me') return json({ user: employee });
    if (input === '/api/tickets') return json({ tickets: options.listed ?? [ticket] });
    if (input === '/api/users/assignees') return json({ users: [{ id: employee.id, name: employee.name, role: employee.role, department: employee.department }] });
    if (input === '/api/tickets/7' && method === 'GET') {
      return options.singleStatus && options.singleStatus !== 200
        ? json({ error: 'Forbidden' }, options.singleStatus)
        : json({ ticket });
    }
    if (input === '/api/tickets/7/comments') return json({ comments: [] });
    if (input === '/api/tickets/7/activity') return json({ activity: [] });
    return json({ error: 'Unexpected request' }, 404);
  }));
}

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

const drawer = () => screen.findByRole('dialog');

describe('ticket URLs', () => {
  it('opens the ticket named in the URL, even after a refresh', async () => {
    window.localStorage.setItem('opsdesk_token', 'test-token');
    window.history.replaceState(null, '', '/tickets/7');
    mockApi();
    render(<App />);

    expect(within(await drawer()).getByRole('heading', { name: 'VPN down' })).toBeTruthy();
    expect(window.location.pathname).toBe('/tickets/7');
  });

  it('gives a ticket its own URL when opened, and Back closes it', async () => {
    window.localStorage.setItem('opsdesk_token', 'test-token');
    mockApi();
    render(<App />);
    await screen.findByText(/Good morning, Emma/);
    fireEvent.click(within(screen.getByRole('navigation', { name: 'Main navigation' })).getByRole('button', { name: /^Tickets/ }));
    fireEvent.click(await within(await screen.findByRole('table')).findByText('VPN down'));
    await drawer();
    expect(window.location.pathname).toBe('/tickets/7');

    window.history.back();
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.location.pathname).toBe('/tickets');
  });

  it('returns to the list URL when the ticket is closed', async () => {
    window.localStorage.setItem('opsdesk_token', 'test-token');
    window.history.replaceState(null, '', '/tickets/7');
    mockApi();
    render(<App />);
    await drawer();

    fireEvent.click(screen.getByRole('button', { name: 'Close ticket details' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(window.location.pathname).toBe('/tickets');
  });

  it('loads a linked ticket that is not in the list', async () => {
    window.localStorage.setItem('opsdesk_token', 'test-token');
    window.history.replaceState(null, '', '/tickets/7');
    mockApi({ listed: [] });
    render(<App />);
    expect(within(await drawer()).getByRole('heading', { name: 'VPN down' })).toBeTruthy();
  });

  it('tells the user when a linked ticket is not accessible', async () => {
    window.localStorage.setItem('opsdesk_token', 'test-token');
    window.history.replaceState(null, '', '/tickets/7');
    mockApi({ listed: [], singleStatus: 403 });
    render(<App />);
    expect(await screen.findByRole('status')).toHaveTextContent(/does not exist or you do not have access/);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(window.location.pathname).toBe('/tickets');
  });
});

describe('login redirects', () => {
  it('sends a signed-out visitor to login and back to the ticket afterwards', async () => {
    window.history.replaceState(null, '', '/tickets/7');
    mockApi();
    render(<App />);

    await screen.findByText('Welcome back');
    expect(window.location.pathname).toBe('/login');
    expect(window.location.search).toBe('?next=%2Ftickets%2F7');

    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'e@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/ }));

    expect(within(await drawer()).getByRole('heading', { name: 'VPN down' })).toBeTruthy();
    expect(window.location.pathname).toBe('/tickets/7');
    expect(window.location.search).toBe('');
  });

  it('goes to the overview after a plain login', async () => {
    mockApi();
    render(<App />);
    await screen.findByText('Welcome back');
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'e@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    await screen.findByText(/Good morning, Emma/);
    expect(window.location.pathname).toBe('/');
  });

  it('returns to login when the session expires, then back to the same page', async () => {
    let expired = false;
    window.localStorage.setItem('opsdesk_token', 'test-token');
    window.history.replaceState(null, '', '/settings');
    mockApi({ expired: () => expired });
    render(<App />);
    await screen.findByRole('heading', { name: 'Settings' });

    // The next protected request is rejected: the token has expired.
    expired = true;
    fireEvent.focus(window);

    expect(await screen.findByText('Welcome back')).toBeTruthy();
    expect(screen.getByRole('alert')).toHaveTextContent('Your session has expired');
    expect(window.localStorage.getItem('opsdesk_token')).toBeNull();
    expect(window.location.pathname).toBe('/login');
    expect(window.location.search).toBe('?next=%2Fsettings');

    expired = false;
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'e@example.test' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/ }));
    await screen.findByRole('heading', { name: 'Settings' });
    expect(window.location.pathname).toBe('/settings');
  });
});

describe('redirect helpers', () => {
  it('only follows paths inside the app', () => {
    expect(nextFromSearch('?next=%2Ftickets%2F7')).toBe('/tickets/7');
    expect(nextFromSearch('?next=https%3A%2F%2Fevil.example')).toBeNull();
    expect(nextFromSearch('?next=%2F%2Fevil.example')).toBeNull();
    expect(nextFromSearch('?next=%2Flogin')).toBeNull();
    expect(nextFromSearch('')).toBeNull();
    expect(loginUrl('/tickets/7')).toBe('/login?next=%2Ftickets%2F7');
    expect(loginUrl('/')).toBe('/login');
  });

  it('serves index.html for every path on Vercel so deep links survive a refresh', () => {
    const config = JSON.parse(vercelJson);
    expect(config.rewrites).toContainEqual({ source: '/(.*)', destination: '/index.html' });
  });
});
