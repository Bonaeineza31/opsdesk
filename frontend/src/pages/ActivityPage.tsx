import { Activity, ArrowRight, Plus, Ticket as TicketIcon } from 'lucide-react';
import { PriorityBadge, StatusBadge } from '../components/common/Badges';
import { PageHeader } from '../components/common/PageHeader';
import type { Ticket } from '../models';
import { formatDateTime, formatTicketId, getTicketActivity } from '../utils';

interface ActivityPageProps {
  tickets: Ticket[];
  onSelect: (ticket: Ticket) => void;
  onCreate: () => void;
}

export function ActivityPage({ tickets, onSelect, onCreate }: ActivityPageProps) {
  const activity = getTicketActivity(tickets).slice(0, 20);

  return (
    <section className="activity-page">
      <PageHeader
        eyebrow="WORKSPACE ACTIVITY"
        title="Activity"
        subtitle="Recent ticket creation and update times for requests you can access."
        action={<button className="button button-primary new-ticket-button" onClick={onCreate}><Plus size={17} /> New ticket</button>}
      />
      <section className="panel activity-panel">
        <div className="activity-panel-heading">
          <div><h2>Recent ticket activity</h2><p>Latest activity first · showing up to 20 requests</p></div>
          <span className="count-pill">{activity.length}</span>
        </div>
        {activity.length ? (
          <ol className="activity-list">
            {activity.map(({ ticket, kind, date }) => (
              <li className="activity-item" key={`${ticket.id}-${kind}`}>
                <span className="activity-marker"><TicketIcon size={16} /></span>
                <div className="activity-item-content">
                  <div className="activity-meta">
                    <strong>{kind === 'created' ? 'Ticket created' : 'Ticket updated'}</strong>
                    <time dateTime={date}>{formatDateTime(date)}</time>
                  </div>
                  <button className="activity-ticket-link" onClick={() => onSelect(ticket)}>
                    <span><strong>{ticket.title}</strong><small>{formatTicketId(ticket.id)} · {ticket.department}</small></span>
                    <ArrowRight size={16} />
                  </button>
                  <div className="activity-badges"><StatusBadge status={ticket.status} /><PriorityBadge priority={ticket.priority} /></div>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="activity-empty">
            <span className="activity-empty-icon"><Activity size={20} /></span>
            <strong>No ticket activity yet</strong>
            <p>New requests and their latest updates will appear here.</p>
            <button className="button button-primary" onClick={onCreate}><Plus size={15} /> Create a request</button>
          </div>
        )}
      </section>
    </section>
  );
}
