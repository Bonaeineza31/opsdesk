import { ArrowRight, ChevronDown, Filter, Ticket as TicketIcon } from 'lucide-react';
import type { StatusFilter, Ticket } from '../../models';
import { formatDate, formatTicketId } from '../../utils';
import { PriorityBadge, StatusBadge } from '../common/Badges';

const STATUS_TABS: { label: string; value: StatusFilter }[] = [
  { label: 'All requests', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'In progress', value: 'in_progress' },
  { label: 'Resolved', value: 'resolved' },
];

interface TicketListProps {
  tickets: Ticket[];
  query: string;
  statusFilter: StatusFilter;
  setStatusFilter: (filter: StatusFilter) => void;
  onSelect: (ticket: Ticket) => void;
  onViewAll: () => void;
  showFilters: boolean;
  /** 'all' for staff (every request), 'own' for employees. */
  scope?: 'own' | 'all';
}

export function TicketList({ tickets, query, statusFilter, setStatusFilter, onSelect, onViewAll, showFilters, scope = 'own' }: TicketListProps) {
  const subtitle = showFilters
    ? (scope === 'all' ? 'Every request submitted across the workspace.' : 'Keep track of your submitted support requests.')
    : (scope === 'all' ? 'Stay in the loop with the latest requests from everyone.' : 'Stay in the loop with your latest support requests.');

  return (
    <section className="panel tickets-panel">
      <div className="panel-heading tickets-heading">
        <div>
          <div className="title-inline"><h2>{showFilters ? 'All requests' : 'Recent requests'}</h2><span className="count-pill">{tickets.length}</span></div>
          <p>{subtitle}</p>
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
          <button className="filter-button" onClick={() => setStatusFilter('all')}><Filter size={15} /> Filters <ChevronDown size={14} /></button>
        </div>
      )}
      <div className="table-wrap">
        <table>
          <thead><tr><th>REQUEST</th><th>STATUS</th><th>PRIORITY</th><th>DEPARTMENT</th><th>CREATED</th><th><span className="sr-only">Open request</span></th></tr></thead>
          <tbody>
            {tickets.length ? tickets.map((ticket) => (
              <tr key={ticket.id} onClick={() => onSelect(ticket)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onSelect(ticket); }}>
                <td><div className="request-cell"><div className={`request-icon request-${ticket.priority}`}><TicketIcon size={16} /></div><div className="request-copy"><strong>{ticket.title}</strong><span>{formatTicketId(ticket.id)} <i /> {ticket.createdBy}</span></div></div></td>
                <td><StatusBadge status={ticket.status} /></td>
                <td><PriorityBadge priority={ticket.priority} /></td>
                <td><span className="department-cell">{ticket.department}</span></td>
                <td><span className="date-cell">{formatDate(ticket.createdAt)}</span></td>
                <td><button className="row-arrow" aria-label={`View ${ticket.title}`}><ArrowRight size={16} /></button></td>
              </tr>
            )) : <tr><td className="empty-row" colSpan={6}>{query ? `No requests match “${query}”.` : 'No requests to show.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="table-bottom"><span>Showing <strong>{tickets.length}</strong> request{tickets.length === 1 ? '' : 's'}</span><button onClick={onViewAll}>See all requests <ArrowRight size={14} /></button></div>
    </section>
  );
}
