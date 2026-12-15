import { useState, type FormEvent } from 'react';
import { Save } from 'lucide-react';
import type { Assignee, Priority, Ticket, TicketStatus, TicketUpdate } from '../../models';
import { errorMessage } from '../../utils';

interface TicketEditFormProps {
  ticket: Ticket;
  departments: string[];
  /** People the ticket can be assigned to; leave out to hide the field. */
  assignees?: Assignee[];
  onSave: (updates: TicketUpdate, assigneeId?: string) => Promise<void>;
  onCancel: () => void;
}

/** Admin-only form for changing a ticket's fields. */
export function TicketEditForm({ ticket, departments, assignees, onSave, onCancel }: TicketEditFormProps) {
  const [assigneeId, setAssigneeId] = useState(ticket.assigneeId == null ? '' : String(ticket.assigneeId));
  const [title, setTitle] = useState(ticket.title);
  const [description, setDescription] = useState(ticket.description);
  const [department, setDepartment] = useState(ticket.department);
  const [priority, setPriority] = useState<Priority>(ticket.priority);
  const [status, setStatus] = useState<TicketStatus>(ticket.status);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    try {
      await onSave({ title: title.trim(), description: description.trim(), department, priority, status }, assigneeId);
    } catch (saveError) {
      setError(errorMessage(saveError));
      setIsSaving(false);
    }
  }

  const departmentOptions = departments.includes(ticket.department) ? departments : [ticket.department, ...departments];

  return (
    <form className="ticket-form ticket-edit-form" onSubmit={submit}>
      <label>Title<input value={title} onChange={(event) => setTitle(event.target.value)} required maxLength={100} /></label>
      <label>Description<textarea value={description} onChange={(event) => setDescription(event.target.value)} required rows={4} maxLength={1000} /></label>
      <div className="form-row">
        <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)}>{departmentOptions.map((item) => <option key={item}>{item}</option>)}</select></label>
        <label>Priority<select value={priority} onChange={(event) => setPriority(event.target.value as Priority)}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>
      </div>
      <label>Status<select value={status} onChange={(event) => setStatus(event.target.value as TicketStatus)}><option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label>
      {assignees && (
        <label>Assign to<select value={assigneeId} onChange={(event) => setAssigneeId(event.target.value)}>{ticket.assigneeId == null && <option value="">Leave unassigned</option>}{assignees.map((person) => <option key={person.id} value={String(person.id)}>{person.name}</option>)}</select></label>
      )}
      {error && <p className="settings-feedback settings-feedback--error" role="alert">{error}</p>}
      <div className="modal-actions">
        <button type="button" className="button button-quiet" onClick={onCancel} disabled={isSaving}>Cancel</button>
        <button type="submit" className="button button-primary" disabled={isSaving}><Save size={15} /> {isSaving ? 'Saving…' : 'Save changes'}</button>
      </div>
    </form>
  );
}
