import { useState } from 'react';
import { UserCheck } from 'lucide-react';
import type { ApiUser, Ticket } from '../../models';
import { errorMessage } from '../../utils';

interface TicketAssignProps {
  ticket: Ticket;
  currentUser: ApiUser;
  assignees: ApiUser[];
  onAssign: (ticket: Ticket, assignee: ApiUser) => Promise<Ticket>;
  onAssigned: (ticket: Ticket) => void;
}

/** Support staff and admins pick who looks after a ticket. */
export function TicketAssign({ ticket, currentUser, assignees, onAssign, onAssigned }: TicketAssignProps) {
  const [choice, setChoice] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const selected = choice || String(ticket.assigneeId ?? '');
  const options = assignees.some((user) => String(user.id) === String(currentUser.id)) ? assignees : [currentUser, ...assignees];

  async function assignTo(assignee: ApiUser | undefined) {
    if (!assignee) return;
    setError('');
    setIsSaving(true);
    try {
      onAssigned(await onAssign(ticket, assignee));
      setChoice('');
    } catch (assignError) {
      setError(errorMessage(assignError));
    } finally {
      setIsSaving(false);
    }
  }

  const isMine = String(ticket.assigneeId) === String(currentUser.id);

  return (
    <div className="detail-assign">
      <div className="detail-section-title">Assignment</div>
      <div className="detail-assign-row">
        <label>Assign to
          <select value={selected} onChange={(event) => setChoice(event.target.value)} disabled={isSaving}>
            <option value="" disabled>Choose a person…</option>
            {options.map((user) => <option key={user.id} value={String(user.id)}>{user.name}</option>)}
          </select>
        </label>
        <button className="button button-quiet" disabled={isSaving || !selected || selected === String(ticket.assigneeId ?? '')} onClick={() => void assignTo(options.find((user) => String(user.id) === selected))}>
          {isSaving ? 'Assigning…' : 'Assign'}
        </button>
        {!isMine && <button className="button button-quiet" disabled={isSaving} onClick={() => void assignTo(currentUser)}><UserCheck size={15} /> Assign to me</button>}
      </div>
      {error && <p className="settings-feedback settings-feedback--error" role="alert">{error}</p>}
    </div>
  );
}
