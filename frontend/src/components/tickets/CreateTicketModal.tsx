import type { FormEvent } from 'react';
import { Plus, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { ApiUser, Priority, TicketInput } from '../../models';
import { ModalBackdrop } from '../common/ModalBackdrop';

interface CreateTicketModalProps {
  departments: string[];
  /** Only passed to support staff and admins, who can hand the request to someone. */
  assignees?: ApiUser[];
  currentUserId?: number | string;
  isSubmitting: boolean;
  onClose: () => void;
  onCreate: (input: TicketInput) => void;
}

export function CreateTicketModal({ departments, assignees, currentUserId, isSubmitting, onClose, onCreate }: CreateTicketModalProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    onCreate({
      title: String(form.get('title')).trim(),
      description: String(form.get('description')).trim(),
      department: String(form.get('department')),
      priority: String(form.get('priority')) as Priority,
      ...(form.get('assigned_to') ? { assigned_to: String(form.get('assigned_to')) } : {}),
    });
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-title">
        <div className="modal-heading"><div className="modal-icon"><Sparkles size={19} /></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button><h2 id="create-title">Create a support request</h2><p>Tell us what you need help with and we’ll take it from here.</p></div>
        <form className="ticket-form" onSubmit={submit}>
          <label>Request title<input name="title" placeholder="e.g. Can't access my email" required maxLength={100} /></label>
          <label>Description<textarea name="description" placeholder="Share a few details to help us resolve this faster..." required rows={4} maxLength={1000} /></label>
          <div className="form-row">
            <label>Department<select name="department" defaultValue={departments[0]} required disabled={!departments.length}>{departments.length ? departments.map((department) => <option key={department}>{department}</option>) : <option value="">No departments yet</option>}</select></label>
            <label>Priority<select name="priority" defaultValue="medium"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label>
          </div>
          {assignees && (
            <label>Assign to<select name="assigned_to" defaultValue=""><option value="">Leave unassigned</option>{assignees.map((person) => <option key={person.id} value={String(person.id)}>{person.name}{String(person.id) === String(currentUserId) ? ' (me)' : ''}</option>)}</select></label>
          )}
          {!departments.length && <div className="auth-error" role="alert">No departments have been set up yet. Ask an admin to add one before creating a request.</div>}
          <div className="form-note"><ShieldCheck size={15} /> Your request will only be visible to you and the support team.</div>
          <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose} disabled={isSubmitting}>Cancel</button><button type="submit" className="button button-primary" disabled={isSubmitting || !departments.length}><Plus size={16} /> {isSubmitting ? 'Submitting…' : 'Submit request'}</button></div>
        </form>
      </section>
    </ModalBackdrop>
  );
}
