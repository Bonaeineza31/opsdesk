import { ArrowRight, Pencil, Ticket as TicketIcon, Trash2 } from 'lucide-react';
import type { ActivityEntry, Ticket } from '../../models';
import { ACTIVITY_LABELS, describeActivity, formatDateTime, formatTicketId } from '../../utils';
import { PriorityBadge, StatusBadge } from '../common/Badges';
import { ConfirmButton } from '../common/ConfirmButton';

interface ActivityItemProps {
  entry: ActivityEntry;
  /** The matching ticket, if it is in the list the user can see. */
  ticket?: Ticket;
  canEdit: boolean;
  canDelete: boolean;
  onOpenTicket: (ticket: Ticket) => void;
  onEdit: (entry: ActivityEntry) => void;
  onDelete: (entry: ActivityEntry) => void;
}

export function ActivityItem({ entry, ticket, canEdit, canDelete, onOpenTicket, onEdit, onDelete }: ActivityItemProps) {
  const description = describeActivity(entry);
  const heading = (
    <span>
      <strong>{entry.ticket_title}</strong>
      {ticket && <small>{formatTicketId(ticket.id)} · {ticket.department}</small>}
    </span>
  );

  return (
    <li className="activity-item">
      <span className="activity-marker"><TicketIcon size={16} /></span>
      <div className="activity-item-content">
        <div className="activity-meta">
          <strong>{ACTIVITY_LABELS[entry.type]}</strong>
          <time dateTime={entry.created_at}>{formatDateTime(entry.created_at)}</time>
        </div>
        {ticket ? (
          <button className="activity-ticket-link" onClick={() => onOpenTicket(ticket)}>{heading}<ArrowRight size={16} /></button>
        ) : (
          <div className="activity-ticket-link activity-ticket-link--static">{heading}</div>
        )}
        {description && <p className="activity-description">{description}</p>}
        <div className="activity-badges">
          {ticket && <><StatusBadge status={ticket.status} /><PriorityBadge priority={ticket.priority} /></>}
          {entry.actor_name && <small className="activity-actor">by {entry.actor_name}</small>}
          {(canEdit || canDelete) && (
            <span className="activity-actions">
              {canEdit && <button className="action-button" aria-label={`Edit note on ${entry.ticket_title}`} onClick={() => onEdit(entry)}><Pencil size={13} /> Edit</button>}
              {canDelete && <ConfirmButton className="action-button action-button--danger" ariaLabel={`Delete activity on ${entry.ticket_title}`} onConfirm={() => onDelete(entry)}><Trash2 size={13} /> Delete</ConfirmButton>}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}
