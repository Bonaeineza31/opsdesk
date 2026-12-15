import { Plus } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { TicketList } from '../components/tickets/TicketList';
import type { ApiUser, StatusFilter, Ticket } from '../models';
import { can } from '../policies/permissions';

export type TicketsView = 'own' | 'all' | 'assigned';

interface TicketsManagePageProps {
  user: ApiUser;
  /** 'own': an employee's requests. 'all': every ticket. 'assigned': tickets assigned to the signed-in staff member. */
  view?: TicketsView;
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
export function TicketsManagePage({ user, view = 'own', tickets, query, statusFilter, setStatusFilter, onView, onEdit, onDelete, onCreate, onBack }: TicketsManagePageProps) {
  const canEdit = can(user.role, 'ticket:edit');
  const canDelete = can(user.role, 'ticket:delete');

  const heading = view === 'assigned' ? 'Assigned to me' : view === 'all' ? 'All tickets' : 'Tickets';
  const subtitle = view === 'assigned'
    ? 'Requests assigned to you. Open one to reply, update its status or reassign it.'
    : view === 'all'
      ? (canDelete ? 'Every ticket in the workspace. Assign, edit and delete tickets.' : 'Every ticket in the workspace. Open one to assign it or update its status.')
      : 'Add new tickets and read the details of every request you can access.';

  return (
    <>
      <PageHeader
        eyebrow="TICKETS"
        title={heading}
        subtitle={subtitle}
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
        title={heading}
        showAssignee={view !== 'own'}
        emptyMessage={view === 'assigned' ? 'Nothing is assigned to you right now.' : undefined}
        scope={can(user.role, 'ticket:viewAll') ? 'all' : 'own'}
        onEdit={canEdit ? onEdit : undefined}
        onDelete={canDelete ? onDelete : undefined}
      />
    </>
  );
}
