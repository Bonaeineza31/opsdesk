import { useState } from 'react';
import { ArrowRight, ChevronDown, Filter, Pencil, Ticket as TicketIcon, Trash2 } from 'lucide-react';
import type { PriorityFilter, StatusFilter, Ticket } from '../../models';
import { formatDate, formatTicketId } from '../../utils';
import { PriorityBadge, StatusBadge } from '../common/Badges';
import { ConfirmButton } from '../common/ConfirmButton';

const STATUS_TABS: { label: string; value: StatusFilter }[] = [
  { label: 'All requests', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'In progress', value: 'in_progress' },
  { label: 'Resolved', value: 'resolved' },
  { label: 'Closed', value: 'closed' },
];

interface TicketListProps {
  tickets: Ticket[];
  query: string;
  statusFilter: StatusFilter;
  setStatusFilter: (filter: StatusFilter) => void;
  priorityFilter?: PriorityFilter;
  setPriorityFilter?: (filter: PriorityFilter) => void;
  departmentFilter?: string;
  setDepartmentFilter?: (filter: string) => void;
  departments?: string[];
  onSelect: (ticket: Ticket) => void;
  onViewAll: () => void;
  showFilters: boolean;
  /** 'all' for staff (every request), 'own' for employees. */
  scope?: 'own' | 'all';
  /** Heading shown when `showFilters` is on (defaults to "All requests"). */
  title?: string;
  /** Row actions. Leave out for a read-only table. */
  onEdit?: (ticket: Ticket) => void;
  onDelete?: (ticket: Ticket) => void;
  /** Show who each ticket is assigned to (support staff and admins). */
  showAssignee?: boolean;
  /** Replaces the default empty-table message. */
  emptyMessage?: string;
  /** Replaces the default line under the heading. */
  subtitle?: string;
}

export function TicketList({ tickets, query, statusFilter, setStatusFilter, priorityFilter = 'all', setPriorityFilter, departmentFilter = 'all', setDepartmentFilter, departments = [], onSelect, onViewAll, showFilters, scope = 'own', title, onEdit, onDelete, showAssignee = false, emptyMessage, subtitle: subtitleOverride }: TicketListProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);
  const hasActions = Boolean(onEdit || onDelete);
  const activeFilterCount = Number(priorityFilter !== 'all') + Number(departmentFilter !== 'all');
  const hasAnyFilter = statusFilter !== 'all' || activeFilterCount > 0;
  const filterDepartments = [...new Set([...departments, ...tickets.map((ticket) => ticket.department)])].sort((a, b) => a.localeCompare(b));
  const subtitle = showFilters
    ? (scope === 'all' ? 'Every request submitted across the workspace.' : 'Keep track of your submitted support requests.')
    : (scope === 'all' ? 'Stay in the loop with the latest requests from everyone.' : 'Stay in the loop with your latest support requests.');

  return (
    <section className="panel tickets-panel">
      <div className="panel-heading tickets-heading">
        <div>
          <div className="title-inline"><h2>{title ?? (showFilters ? 'All requests' : 'Recent requests')}</h2><span className="count-pill">{tickets.length}</span></div>
          <p>{subtitleOverride ?? subtitle}</p>
        </div>
        <button className="text-button" onClick={onViewAll}>{showFilters ? 'Back to overview' : 'View all requests'} <ArrowRight size={15} /></button>
      </div>
      {showFilters && (
        <div className="ticket-controls">
          <div className="filter-tabs" role="group" aria-label="Filter tickets by status">
            {STATUS_TABS.map((status) => (
              <button key={status.value} className={statusFilter === status.value ? 'filter-tab filter-tab--active' : 'filter-tab'} onClick={() => setStatusFilter(status.value)}>{status.label}</button>
            ))}
          </div>
          <button className="filter-button" aria-expanded={filtersOpen} aria-controls="ticket-filter-options" onClick={() => setFiltersOpen((open) => !open)}>
            <Filter size={15} /> Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''} <ChevronDown size={14} />
          </button>
        </div>
      )}
      {showFilters && filtersOpen && (
        <div className="ticket-filter-options" id="ticket-filter-options" role="group" aria-label="Additional ticket filters">
          <label>
            Priority
            <select aria-label="Filter by priority" value={priorityFilter} onChange={(event) => setPriorityFilter?.(event.target.value as PriorityFilter)}>
              <option value="all">All priorities</option>
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="critical">Critical</option>
            </select>
          </label>
          <label>
            Department
            <select aria-label="Filter by department" value={departmentFilter} onChange={(event) => setDepartmentFilter?.(event.target.value)}>
              <option value="all">All departments</option>
              {filterDepartments.map((department) => <option key={department} value={department}>{department}</option>)}
            </select>
          </label>
          {hasAnyFilter && (
            <button className="text-button" onClick={() => {
              setStatusFilter('all');
              setPriorityFilter?.('all');
              setDepartmentFilter?.('all');
            }}>Clear filters</button>
          )}
        </div>
      )}
      <div className="table-wrap">
        <table>
          <thead><tr><th>REQUEST</th><th>STATUS</th><th>PRIORITY</th><th>DEPARTMENT</th>{showAssignee && <th>ASSIGNED TO</th>}<th>CREATED</th>{hasActions && <th><span className="sr-only">Actions</span></th>}<th><span className="sr-only">Open request</span></th></tr></thead>
          <tbody>
            {tickets.length ? tickets.map((ticket) => (
              <tr key={ticket.id} onClick={() => onSelect(ticket)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onSelect(ticket); }}>
                <td><div className="request-cell"><div className={`request-icon request-${ticket.priority}`}><TicketIcon size={16} /></div><div className="request-copy"><strong>{ticket.title}</strong><span>{formatTicketId(ticket.id)} <i /> {ticket.createdBy}</span></div></div></td>
                <td><StatusBadge status={ticket.status} /></td>
                <td><PriorityBadge priority={ticket.priority} /></td>
                <td><span className="department-cell">{ticket.department}</span></td>
                {showAssignee && <td><span className="department-cell">{ticket.assignee ?? 'Unassigned'}</span></td>}
                <td><span className="date-cell">{formatDate(ticket.createdAt)}</span></td>
                {hasActions && (
                  <td onClick={(event) => event.stopPropagation()} onKeyDown={(event) => event.stopPropagation()}>
                    <div className="row-actions">
                      {onEdit && <button className="action-button" aria-label={`Edit ${ticket.title}`} onClick={() => onEdit(ticket)}><Pencil size={14} /> Edit</button>}
                      {onDelete && <ConfirmButton className="action-button action-button--danger" ariaLabel={`Delete ${ticket.title}`} confirmLabel="Confirm delete" onConfirm={() => onDelete(ticket)}><Trash2 size={14} /> Delete</ConfirmButton>}
                    </div>
                  </td>
                )}
                <td><button className="row-arrow" aria-label={`View ${ticket.title}`}><ArrowRight size={16} /></button></td>
              </tr>
            )) : <tr><td className="empty-row" colSpan={(hasActions ? 7 : 6) + (showAssignee ? 1 : 0)}>{query ? `No requests match “${query}”.` : hasAnyFilter ? 'No requests match the selected filters.' : emptyMessage ?? 'No requests to show.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="table-bottom"><span>Showing <strong>{tickets.length}</strong> request{tickets.length === 1 ? '' : 's'}</span><button onClick={onViewAll}>See all requests <ArrowRight size={14} /></button></div>
    </section>
  );
}
