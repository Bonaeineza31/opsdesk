import { Plus } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import { TicketList } from '../components/tickets/TicketList';
import { UnassignedQueue } from '../components/tickets/UnassignedQueue';
import type { ApiUser, Assignee, PriorityFilter, StatusFilter, Ticket, TicketUpdate } from '../models';
import { can } from '../policies/permissions';

export type TicketsView = 'own' | 'all';

interface TicketsManagePageProps {
  user: ApiUser;
  /** 'own': an employee's requests. 'all': every ticket. */
  view?: TicketsView;
  tickets: Ticket[];
  query: string;
  statusFilter: StatusFilter;
  setStatusFilter: (filter: StatusFilter) => void;
  priorityFilter: PriorityFilter;
  setPriorityFilter: (filter: PriorityFilter) => void;
  departmentFilter: string;
  setDepartmentFilter: (filter: string) => void;
  departments: string[];
  onView: (ticket: Ticket) => void;
  onEdit: (ticket: Ticket) => void;
  onDelete: (ticket: Ticket) => void;
  onCreate: () => void;
  onBack: () => void;
  /** Staff tools shown above the 'All tickets' list: requests that still need an owner. */
  queue?: {
    tickets: Ticket[];
    assignees: Assignee[];
    departments: string[];
    onAssign: (ticket: Ticket, assignee: Assignee) => Promise<Ticket>;
    onUpdate: (ticket: Ticket, updates: TicketUpdate) => Promise<Ticket>;
  };
}

/**
 * The Tickets menu.
 * Admins can add, read, edit and delete. Everyone else can add and read.
 */
export function TicketsManagePage({ user, view = 'own', tickets, query, statusFilter, setStatusFilter, priorityFilter, setPriorityFilter, departmentFilter, setDepartmentFilter, departments, onView, onEdit, onDelete, onCreate, onBack, queue }: TicketsManagePageProps) {
  const canEdit = can(user.role, 'ticket:edit');
  const canDelete = can(user.role, 'ticket:delete');

  const heading = view === 'all' ? 'All tickets' : 'Tickets';
  const subtitle = view === 'all'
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
      {view === 'all' && queue && (
        <UnassignedQueue tickets={queue.tickets} currentUser={user} assignees={queue.assignees} departments={queue.departments} onAssign={queue.onAssign} onUpdate={queue.onUpdate} onView={onView} />
      )}
      <TicketList
        tickets={tickets}
        query={query}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        priorityFilter={priorityFilter}
        setPriorityFilter={setPriorityFilter}
        departmentFilter={departmentFilter}
        setDepartmentFilter={setDepartmentFilter}
        departments={departments}
        onSelect={onView}
        onViewAll={onBack}
        showFilters
        title={heading}
        showAssignee={view !== 'own'}
        scope={can(user.role, 'ticket:viewAll') ? 'all' : 'own'}
        onEdit={canEdit ? onEdit : undefined}
        onDelete={canDelete ? onDelete : undefined}
      />
    </>
  );
}
