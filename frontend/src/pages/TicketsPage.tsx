import { Plus } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { TicketList } from '../components/tickets/TicketList';
import type { ApiUser, StatusFilter, Ticket } from '../models';
import { can } from '../policies/permissions';

interface TicketsPageProps {
  user: ApiUser;
  tickets: Ticket[];
  query: string;
  statusFilter: StatusFilter;
  setStatusFilter: (filter: StatusFilter) => void;
  onSelect: (ticket: Ticket) => void;
  onBack: () => void;
  onCreate: () => void;
}

/** Employees see their own requests; support staff and admins see everyone's. */
export function TicketsPage({ user, tickets, query, statusFilter, setStatusFilter, onSelect, onBack, onCreate }: TicketsPageProps) {
  const seesEverything = can(user.role, 'ticket:viewAll');
  const todayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()).toUpperCase();

  return (
    <>
      <PageHeader
        eyebrow={todayLabel}
        title={seesEverything ? 'All requests' : 'Your tickets'}
        subtitle={seesEverything
          ? 'Every request from across the workspace, so nothing waits unseen.'
          : 'Track your requests and stay up to date with every response.'}
        action={<button className="button button-primary new-ticket-button" onClick={onCreate}><Plus size={17} /> New ticket</button>}
      />
      <TicketList
        tickets={tickets}
        query={query}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        onSelect={onSelect}
        onViewAll={onBack}
        showFilters
        scope={seesEverything ? 'all' : 'own'}
      />
    </>
  );
}
