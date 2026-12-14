import { Plus } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { TicketList } from '../components/tickets/TicketList';
import type { ApiUser, StatusFilter, Ticket } from '../models';
import { can } from '../policies/permissions';

interface TicketsManagePageProps {
  user: ApiUser;
  tickets: Ticket[];
  query: string;
  statusFilter: StatusFilter;
  setStatusFilter: (filter: StatusFilter) => void;
  onView: (ticket: Ticket) => void;
  onEdit: (ticket: Ticket) => void;
  onDelete: (ticket: Ticket) => void;
  onCreate: () => void;
  onBack: () => void;
}

/**
 * The Tickets menu.
 * Admins can add, read, edit and delete. Everyone else can add and read.
 */
export function TicketsManagePage({ user, tickets, query, statusFilter, setStatusFilter, onView, onEdit, onDelete, onCreate, onBack }: TicketsManagePageProps) {
  const canEdit = can(user.role, 'ticket:edit');
  const canDelete = can(user.role, 'ticket:delete');

  return (
    <>
      <PageHeader
        eyebrow="TICKETS"
        title="Tickets"
        subtitle={canEdit || canDelete
          ? 'Add, read, edit and delete tickets.'
          : 'Add new tickets and read the details of every request you can access.'}
        action={<button className="button button-primary new-ticket-button" onClick={onCreate}><Plus size={17} /> Add ticket</button>}
      />
      <TicketList
        tickets={tickets}
        query={query}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        onSelect={onView}
        onViewAll={onBack}
        showFilters
        title="All tickets"
        scope={can(user.role, 'ticket:viewAll') ? 'all' : 'own'}
        onEdit={canEdit ? onEdit : undefined}
        onDelete={canDelete ? onDelete : undefined}
      />
    </>
  );
}
