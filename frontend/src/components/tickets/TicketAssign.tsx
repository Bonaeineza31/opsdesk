import { useState } from 'react';
import { UserCheck } from 'lucide-react';
import type { ApiUser, Assignee, Ticket, TicketUpdate } from '../../models';
import { errorMessage } from '../../utils';

interface TicketAssignProps {
  ticket: Ticket;
  currentUser: ApiUser;
  assignees: Assignee[];
  onAssign: (ticket: Ticket, assignee: Assignee) => Promise<Ticket>;
  onAssigned: (ticket: Ticket) => void;
  /** Departments a ticket can be routed to. */
  departments: string[];
  onUpdate: (ticket: Ticket, updates: TicketUpdate) => Promise<Ticket>;
  /** Drop the heading, for use inside a list row. */
  compact?: boolean;
}

/** Support staff and admins pick who looks after a ticket. */
export function TicketAssign({ ticket, currentUser, assignees, onAssign, onAssigned, departments, onUpdate, compact = false }: TicketAssignProps) {
  const [department, setDepartment] = useState('');
  const [isMoving, setIsMoving] = useState(false);
  const departmentChoice = department || ticket.department;
  const departmentOptions = departments.includes(ticket.department) ? departments : [ticket.department, ...departments];

  async function moveToDepartment() {
    setError('');
    setIsMoving(true);
    try {
      onAssigned(await onUpdate(ticket, { department: departmentChoice }));
      setDepartment('');
    } catch (moveError) {
      setError(errorMessage(moveError));
    } finally {
      setIsMoving(false);
    }
  }

  const [choice, setChoice] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const selected = choice || String(ticket.assigneeId ?? '');
  const options: Assignee[] = assignees.some((user) => String(user.id) === String(currentUser.id)) ? assignees : [currentUser, ...assignees];

  async function assignTo(assignee: Assignee | undefined) {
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
    <div className={compact ? 'detail-assign detail-assign--compact' : 'detail-assign'}>
      {!compact && <div className="detail-section-title">Assignment</div>}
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
      <div className="detail-assign-row">
        <label>Department
          <select value={departmentChoice} onChange={(event) => setDepartment(event.target.value)} disabled={isMoving}>
            {departmentOptions.map((name) => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <button className="button button-quiet" disabled={isMoving || departmentChoice === ticket.department} onClick={() => void moveToDepartment()}>{isMoving ? 'Moving…' : 'Move to department'}</button>
      </div>
      {error && <p className="settings-feedback settings-feedback--error" role="alert">{error}</p>}
    </div>
  );
}
