import { useMemo, useState } from 'react';
import { Activity, MessageSquarePlus, Plus } from 'lucide-react';
import { ActivityItem } from '../components/activity/ActivityItem';
import { ActivityNoteModal } from '../components/activity/ActivityNoteModal';
import { PageHeader } from '../components/common/PageHeader';
import { useActivity } from '../hooks';
import type { ActivityEntry, ApiUser, Ticket } from '../models';
import { can } from '../policies/permissions';
import { activityFromTickets, errorMessage } from '../utils';

interface ActivityPageProps {
  token: string;
  user: ApiUser;
  tickets: Ticket[];
  onSelect: (ticket: Ticket) => void;
  onCreate: () => void;
  onNotice: (message: string) => void;
}

export function ActivityPage({ token, user, tickets, onSelect, onCreate, onNotice }: ActivityPageProps) {
  const { entries, isLoading, error, add, edit, remove } = useActivity(token);
  const [editing, setEditing] = useState<ActivityEntry | 'new' | null>(null);

  // If the activity log can't be loaded, show what we can work out from the tickets (read-only).
  const isFallback = Boolean(error);
  const shown = useMemo(
    () => (isFallback ? activityFromTickets(tickets) : entries).slice(0, 50),
    [isFallback, tickets, entries],
  );
  const ticketFor = (entry: ActivityEntry) => tickets.find((ticket) => String(ticket.recordId) === String(entry.ticket_id));

  const canAdd = !isFallback && can(user.role, 'activity:create') && tickets.length > 0;
  const canManage = !isFallback && can(user.role, 'activity:manage');

  async function save(input: { ticketId: number | string; message: string }) {
    if (editing && editing !== 'new') {
      await edit(editing.id, { details: { message: input.message } });
      onNotice('Note updated.');
    } else {
      await add({ ticket_id: input.ticketId, type: 'note', details: { message: input.message } });
      onNotice('Note added.');
    }
  }

  async function removeEntry(entry: ActivityEntry) {
    try {
      await remove(entry.id);
      onNotice('Activity deleted.');
    } catch (deleteError) {
      onNotice(errorMessage(deleteError));
    }
  }

  return (
    <section className="activity-page">
      <PageHeader
        eyebrow="WORKSPACE ACTIVITY"
        title="Activity"
        subtitle="Recent ticket creation and update times for requests you can access."
        action={
          <div className="header-actions">
            {canAdd && <button className="button button-quiet new-ticket-button" onClick={() => setEditing('new')}><MessageSquarePlus size={16} /> Add note</button>}
            <button className="button button-primary new-ticket-button" onClick={onCreate}><Plus size={17} /> New ticket</button>
          </div>
        }
      />
      <section className="panel activity-panel">
        <div className="activity-panel-heading">
          <div><h2>Recent ticket activity</h2><p>Latest activity first · showing up to 50 entries</p></div>
          <span className="count-pill">{shown.length}</span>
        </div>
        {isFallback && <p className="activity-fallback">The activity log is unavailable right now, so this list is built from your tickets.</p>}
        {shown.length ? (
          <ol className="activity-list">
            {shown.map((entry) => (
              <ActivityItem
                key={entry.id}
                entry={entry}
                ticket={ticketFor(entry)}
                canEdit={canManage && entry.type === 'note'}
                canDelete={canManage}
                onOpenTicket={onSelect}
                onEdit={setEditing}
                onDelete={removeEntry}
              />
            ))}
          </ol>
        ) : (
          <div className="activity-empty">
            <span className="activity-empty-icon"><Activity size={20} /></span>
            <strong>{isLoading ? 'Loading activity…' : 'No ticket activity yet'}</strong>
            <p>New requests and their latest updates will appear here.</p>
            <button className="button button-primary" onClick={onCreate}><Plus size={15} /> Create a request</button>
          </div>
        )}
      </section>

      {editing && (
        <ActivityNoteModal
          tickets={tickets}
          entry={editing === 'new' ? undefined : editing}
          onClose={() => setEditing(null)}
          onSubmit={save}
        />
      )}
    </section>
  );
}
