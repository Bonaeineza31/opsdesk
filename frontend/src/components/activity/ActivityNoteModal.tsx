import { useState, type FormEvent } from 'react';
import { MessageSquarePlus, Save, X } from 'lucide-react';
import type { ActivityEntry, Ticket } from '../../models';
import { errorMessage, formatTicketId } from '../../utils';
import { ModalBackdrop } from '../common/ModalBackdrop';

interface ActivityNoteModalProps {
  /** Tickets to choose from when adding a note. */
  tickets: Ticket[];
  /** When set, the modal edits this note instead of creating one. */
  entry?: ActivityEntry;
  onClose: () => void;
  onSubmit: (input: { ticketId: number | string; message: string }) => Promise<void>;
}

export function ActivityNoteModal({ tickets, entry, onClose, onSubmit }: ActivityNoteModalProps) {
  const isEdit = Boolean(entry);
  const [ticketId, setTicketId] = useState<string>(String(entry?.ticket_id ?? tickets[0]?.recordId ?? ''));
  const [message, setMessage] = useState(typeof entry?.details.message === 'string' ? entry.details.message : '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    try {
      await onSubmit({ ticketId, message: message.trim() });
      onClose();
    } catch (saveError) {
      setError(errorMessage(saveError));
      setIsSaving(false);
    }
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="note-title">
        <div className="modal-heading">
          <div className="modal-icon"><MessageSquarePlus size={19} /></div>
          <button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
          <h2 id="note-title">{isEdit ? 'Edit note' : 'Add an activity note'}</h2>
          <p>{isEdit ? 'Change the text of this note.' : 'Record what happened on a request so the team can follow along.'}</p>
        </div>
        <form className="ticket-form" onSubmit={submit}>
          {error && <div className="auth-error" role="alert">{error}</div>}
          {!isEdit && (
            <label>Request
              <select value={ticketId} onChange={(event) => setTicketId(event.target.value)} required>
                {tickets.map((ticket) => <option key={ticket.id} value={String(ticket.recordId)}>{formatTicketId(ticket.id)} · {ticket.title}</option>)}
              </select>
            </label>
          )}
          <label>Note<textarea value={message} onChange={(event) => setMessage(event.target.value)} required rows={4} maxLength={1000} placeholder="e.g. Called the user and reset their VPN profile." /></label>
          <div className="modal-actions">
            <button type="button" className="button button-quiet" onClick={onClose} disabled={isSaving}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={isSaving || !message.trim()}><Save size={15} /> {isSaving ? 'Saving…' : isEdit ? 'Save changes' : 'Add note'}</button>
          </div>
        </form>
      </section>
    </ModalBackdrop>
  );
}
