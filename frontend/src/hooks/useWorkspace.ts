import { useCallback, useEffect, useState } from 'react';
import type { Assignee, AuthenticatedSession, DashboardSummary, Ticket, TicketInput, TicketUpdate } from '../models';
import { can } from '../policies/permissions';
import {
  assignTicket,
  createTicket,
  deleteTicket,
  getDashboardSummary,
  getTickets,
  updateTicket,
} from '../services';
import { errorMessage } from '../utils';

/** Loads the signed-in user's tickets (and the dashboard summary for staff) and exposes ticket actions. */
export function useWorkspace(session: AuthenticatedSession | null) {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [loadError, setLoadError] = useState('');
  const [hasLoaded, setHasLoaded] = useState(false);

  const token = session?.token;
  const user = session?.user;
  const wantsSummary = Boolean(user && can(user.role, 'dashboard:view'));

  const refreshSummary = useCallback(async () => {
    if (!token || !wantsSummary) return;
    setSummary(await getDashboardSummary(token));
  }, [token, wantsSummary]);

  const load = useCallback(async (silent = false) => {
    if (!token || !user) return;
    if (!silent) setLoadError('');
    try {
      const [nextTickets, nextSummary] = await Promise.all([
        getTickets(token, user),
        wantsSummary ? getDashboardSummary(token) : Promise.resolve(null),
      ]);
      setTickets(nextTickets);
      setSummary(nextSummary);
    } catch (error) {
      // A background refresh should not replace what is on screen with an error banner.
      if (!silent) setLoadError(errorMessage(error));
    } finally {
      setHasLoaded(true);
    }
  }, [token, user, wantsSummary]);

  // Reload when the signed-in account changes; clear everything on sign-out.
  useEffect(() => {
    if (!token) {
      setTickets([]);
      setSummary(null);
      setLoadError('');
      setHasLoaded(false);
      return;
    }
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  // Pick up changes made by other people (e.g. support staff updating an employee's ticket).
  useEffect(() => {
    if (!token) return undefined;
    const refresh = () => { if (document.visibilityState === 'visible') void load(true); };
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [token, load]);

  /** Creates a ticket. `warning` is set when the ticket saved but the dashboard refresh failed. */
  async function addTicket(input: TicketInput, people: Assignee[] = []): Promise<{ ticket: Ticket; warning?: string }> {
    if (!session) throw new Error('Please sign in again before creating a request.');
    const ticket = await createTicket(session.token, session.user, input, people);
    setTickets((current) => [ticket, ...current]);
    try {
      await refreshSummary();
      return { ticket };
    } catch (error) {
      return { ticket, warning: `Request saved, but dashboard refresh failed: ${errorMessage(error)}` };
    }
  }

  async function editTicket(ticket: Ticket, updates: TicketUpdate): Promise<Ticket> {
    if (!session) throw new Error('Please sign in again.');
    const updated = await updateTicket(session.token, ticket, updates, session.user);
    setTickets((current) => current.map((item) => (item.id === ticket.id ? updated : item)));
    await refreshSummary().catch(() => undefined);
    return updated;
  }

  async function assign(ticket: Ticket, assignee: Assignee): Promise<Ticket> {
    if (!session) throw new Error('Please sign in again.');
    const updated = await assignTicket(session.token, ticket, assignee);
    setTickets((current) => current.map((item) => (item.id === ticket.id ? updated : item)));
    return updated;
  }

  async function removeTicket(ticket: Ticket): Promise<void> {
    if (!session) throw new Error('Please sign in again.');
    await deleteTicket(session.token, ticket);
    setTickets((current) => current.filter((item) => item.id !== ticket.id));
    await refreshSummary().catch(() => undefined);
  }

  function renameOwner(userId: number | string, name: string) {
    setTickets((current) => current.map((ticket) => (
      String(ticket.createdById) === String(userId) ? { ...ticket, createdBy: name } : ticket
    )));
  }

  return { tickets, summary, loadError, hasLoaded, reload: () => load(), addTicket, editTicket, assign, removeTicket, renameOwner };
}
