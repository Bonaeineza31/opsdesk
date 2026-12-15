import { useState } from 'react';
import { ArrowRight, Pencil, Ticket as TicketIcon, Trash2 } from 'lucide-react';
import type { ActivityEntry, Ticket } from '../../models';
import { ACTIVITY_LABELS, describeActivity, formatDateTime, formatTicketId } from '../../utils';
import { PriorityBadge, StatusBadge } from '../common/Badges';
import { ConfirmButton } from '../common/ConfirmButton';

const VISIBLE_AT_FIRST = 3;

interface ActivityGroupProps {
  /** Every entry for one ticket, newest first. */
  entries: ActivityEntry[];
  /** The matching ticket, if it is in the list the user can see. */
  ticket?: Ticket;
  canEdit: (entry: ActivityEntry) => boolean;
  canDelete: boolean;
  onOpenTicket: (ticket: Ticket) => void;
  onEdit: (entry: ActivityEntry) => void;
  onDelete: (entry: ActivityEntry) => void;
}

/** One card per ticket: its title once, then everything that happened to it. */
export function ActivityGroup({ entries, ticket, canEdit, canDelete, onOpenTicket, onEdit, onDelete }: ActivityGroupProps) {
  const [showAll, setShowAll] = useState(false);
  const title = entries[0].ticket_title;
  const visible = showAll ? entries : entries.slice(0, VISIBLE_AT_FIRST);
  const heading = (
    <span>
      <strong>{title}</strong>
      {ticket && <small>{formatTicketId(ticket.id)} · {ticket.department}</small>}
    </span>
  );

  return (
    <li className="activity-item activity-group">
      <span className="activity-marker"><TicketIcon size={16} /></span>
      <div className="activity-item-content">
        <div className="activity-meta">
          <strong>{entries.length} {entries.length === 1 ? 'update' : 'updates'}</strong>
          <time dateTime={entries[0].created_at}>Latest {formatDateTime(entries[0].created_at)}</time>
        </div>
        {ticket ? (
          <button className="activity-ticket-link" onClick={() => onOpenTicket(ticket)}>{heading}<ArrowRight size={16} /></button>
        ) : (
          <div className="activity-ticket-link activity-ticket-link--static">{heading}</div>
        )}
        {ticket && <div className="activity-badges"><StatusBadge status={ticket.status} /><PriorityBadge priority={ticket.priority} /></div>}
        <ul className="activity-events">
          {visible.map((entry) => {
            const description = describeActivity(entry);
            return (
              <li key={entry.id}>
                <div className="activity-meta">
                  <strong>{ACTIVITY_LABELS[entry.type]}</strong>
                  <time dateTime={entry.created_at}>{formatDateTime(entry.created_at)}</time>
                </div>
                {description && <p className="activity-description">{description}</p>}
                <div className="activity-badges">
                  {entry.actor_name && <small className="activity-actor">by {entry.actor_name}</small>}
                  {(canEdit(entry) || canDelete) && (
                    <span className="activity-actions">
                      {canEdit(entry) && <button className="action-button" aria-label={`Edit note on ${entry.ticket_title}`} onClick={() => onEdit(entry)}><Pencil size={13} /> Edit</button>}
                      {canDelete && <ConfirmButton className="action-button action-button--danger" ariaLabel={`Delete activity on ${entry.ticket_title}`} onConfirm={() => onDelete(entry)}><Trash2 size={13} /> Delete</ConfirmButton>}
                    </span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
        {entries.length > VISIBLE_AT_FIRST && (
          <button className="text-button" onClick={() => setShowAll(!showAll)}>
            {showAll ? 'Show fewer' : `Show all ${entries.length} updates`}
          </button>
        )}
      </div>
    </li>
  );
}
