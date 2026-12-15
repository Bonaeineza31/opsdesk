import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { Sidebar } from '../components/layout/Sidebar';

afterEach(cleanup);

describe('sidebar', () => {
  it.each(['admin', 'support_staff', 'employee'] as const)('has no Assigned to me item for %s', (role) => {
    const user = { id: 1, name: 'T', email: 't@example.test', role, department: 'IT' };
    render(<Sidebar user={user} activePage="Overview" ticketCount={0} isOpen onNavigate={() => undefined} onClose={() => undefined} />);
    const items = screen.getAllByRole('navigation').flatMap((nav) => Array.from(nav.querySelectorAll('button')).map((b) => b.textContent?.replace(/\d+$/, '').trim()));
    expect(items).not.toContain('Assigned to me');
    expect(screen.queryByText(/assigned to me/i)).toBeNull();
  });
});
