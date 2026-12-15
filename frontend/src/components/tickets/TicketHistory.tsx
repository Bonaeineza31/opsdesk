import { useEffect, useState } from 'react';
import type { ActivityEntry, Ticket } from '../../models';
import { getTicketHistory } from '../../services';
import { ACTIVITY_LABELS, describeActivity, formatDateTime } from '../../utils';

/** What has happened to a ticket, newest first. Employees see this for their own tickets. */
export function TicketHistory({ token, ticket, refreshKey = 0 }: { token: string; ticket: Ticket; refreshKey?: number }) {
  const [entries, setEntries] = useState<ActivityEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setFailed(false);
    getTicketHistory(token, ticket)
      .then((list) => { if (!cancelled) setEntries(list); })
      .catch(() => { if (!cancelled) setFailed(true); });
    return () => { cancelled = true; };
    // Reload whenever the ticket changes (status, assignee, edits).
  }, [token, ticket.recordId, ticket.updatedAt, ticket.status, ticket.assigneeId, refreshKey]);

  return (
    <div className="detail-history">
      <div className="detail-section-title">History</div>
      {failed && !entries && <p className="hover-card-empty">History is unavailable right now.</p>}
      {entries && !entries.length && <p className="hover-card-empty">No changes recorded yet.</p>}
      {entries && entries.length > 0 && (
        <ul className="history-list">
          {entries.map((entry) => (
            <li key={entry.id}>
              <strong>{ACTIVITY_LABELS[entry.type]}</strong>
              {describeActivity(entry) && <span>{describeActivity(entry)}</span>}
              <small>{entry.actor_name ? `${entry.actor_name} · ` : ''}<time dateTime={entry.created_at}>{formatDateTime(entry.created_at)}</time></small>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
