import { Inbox } from 'lucide-react';
import type { ApiUser, Assignee, Ticket, TicketUpdate } from '../../models';
import { formatTicketId } from '../../utils';
import { PriorityBadge } from '../common/Badges';
import { TicketAssign } from './TicketAssign';

interface UnassignedQueueProps {
  /** Open or in-progress tickets nobody owns yet. */
  tickets: Ticket[];
  currentUser: ApiUser;
  assignees: Assignee[];
  departments: string[];
  onAssign: (ticket: Ticket, assignee: Assignee) => Promise<Ticket>;
  onUpdate: (ticket: Ticket, updates: TicketUpdate) => Promise<Ticket>;
  onView: (ticket: Ticket) => void;
}

/** Requests waiting for an owner: pick one up, hand it to a colleague, or send it to another department. */
export function UnassignedQueue({ tickets, currentUser, assignees, departments, onAssign, onUpdate, onView }: UnassignedQueueProps) {
  return (
    <section className="panel tickets-panel unassigned-queue" aria-label="Needs an owner">
      <div className="panel-heading tickets-heading">
        <div>
          <div className="title-inline"><h2>Needs an owner</h2><span className="count-pill">{tickets.length}</span></div>
          <p>Requests nobody is handling yet. Assign them to a person or move them to the right department.</p>
        </div>
      </div>
      {tickets.length ? (
        <ul className="queue-list">
          {tickets.map((ticket) => (
            <li key={ticket.id} className="queue-item">
              <button className="queue-title" onClick={() => onView(ticket)}>
                <strong>{ticket.title}</strong>
                <span>{formatTicketId(ticket.id)} · {ticket.department} · {ticket.createdBy}</span>
              </button>
              <PriorityBadge priority={ticket.priority} />
              <TicketAssign
                ticket={ticket}
                currentUser={currentUser}
                assignees={assignees}
                onAssign={onAssign}
                onAssigned={() => undefined}
                departments={departments}
                onUpdate={onUpdate}
                compact
              />
            </li>
          ))}
        </ul>
      ) : (
        <p className="hover-card-empty"><Inbox size={14} /> Every open request has an owner.</p>
      )}
    </section>
  );
}
