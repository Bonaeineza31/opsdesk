import { useEffect, useState } from 'react';
import { CheckCircle2, Pencil, RotateCcw, Ticket as TicketIcon, Trash2, X } from 'lucide-react';
import type { ApiUser, Assignee, Ticket, TicketUpdate } from '../../models';
import { errorMessage, formatDate, formatTicketId } from '../../utils';
import { PriorityBadge, StatusBadge } from '../common/Badges';
import { ConfirmButton } from '../common/ConfirmButton';
import { ModalBackdrop } from '../common/ModalBackdrop';
import { TicketComments } from './TicketComments';
import { TicketAssign } from './TicketAssign';
import { TicketEditForm } from './TicketEditForm';
import { TicketHistory } from './TicketHistory';

interface TicketDetailProps {
  ticket: Ticket;
  token: string;
  currentUser: ApiUser;
  /** People a ticket can be assigned to; only passed to staff who may assign. */
  assignees?: Assignee[];
  onAssign?: (ticket: Ticket, assignee: Assignee) => Promise<Ticket>;
  departments: string[];
  /** Admin-only abilities. Support staff and employees get a read-only view. */
  /** Support staff and admins can resolve (and reopen) a request. */
  canResolve: boolean;
  canEdit: boolean;
  canDelete: boolean;
  onUpdate: (ticket: Ticket, updates: TicketUpdate) => Promise<Ticket>;
  onDelete: (ticket: Ticket) => Promise<void>;
  /** Open straight into the edit form (used by the Edit button in the Tickets table). */
  startEditing?: boolean;
  onClose: () => void;
}

export function TicketDetail({ ticket, token, currentUser, assignees = [], onAssign, departments, canResolve, canEdit, canDelete, startEditing = false, onUpdate, onDelete, onClose }: TicketDetailProps) {
  const [current, setCurrent] = useState(ticket);
  const [isEditing, setIsEditing] = useState(startEditing && canEdit);
  const [error, setError] = useState('');
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);

  // Show changes made elsewhere (e.g. support updated the ticket) while the drawer is open.
  useEffect(() => { setCurrent(ticket); }, [ticket]);

  async function save(updates: TicketUpdate, assigneeId?: string) {
    const updated = await onUpdate(current, updates);
    setCurrent(updated);
    // The assignee is its own API call; only make it when the person actually changed.
    const person = assigneeId ? assignees.find((item) => String(item.id) === assigneeId) : undefined;
    if (person && onAssign && String(updated.assigneeId) !== assigneeId) {
      setCurrent(await onAssign(updated, person));
    }
    setIsEditing(false);
  }

  const isResolved = current.status === 'resolved' || current.status === 'closed';

  async function changeStatus(status: 'resolved' | 'open') {
    setError('');
    setIsChangingStatus(true);
    try {
      setCurrent(await onUpdate(current, { status }));
    } catch (statusError) {
      setError(errorMessage(statusError));
    } finally {
      setIsChangingStatus(false);
    }
  }

  async function remove() {
    setError('');
    try {
      await onDelete(current);
      onClose();
    } catch (deleteError) {
      setError(errorMessage(deleteError));
    }
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <aside className="detail-drawer" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div className="detail-top"><span className="detail-id">{formatTicketId(current.id)}</span><button className="icon-button" aria-label="Close ticket details" onClick={onClose}><X size={19} /></button></div>
        <div className="detail-title-icon"><TicketIcon size={20} /></div>

        {isEditing ? (
          <>
            <h2 id="detail-title">Edit request</h2>
            <TicketEditForm ticket={current} departments={departments} assignees={onAssign ? assignees : undefined} onSave={save} onCancel={() => setIsEditing(false)} />
          </>
        ) : (
          <>
            <h2 id="detail-title">{current.title}</h2>
            <p className="detail-description">{current.description}</p>
            <div className="detail-badges"><StatusBadge status={current.status} /><PriorityBadge priority={current.priority} /></div>
            <div className="detail-separator" />
            <div className="detail-section-title">Request details</div>
            <dl className="detail-list"><div><dt>Department</dt><dd>{current.department}</dd></div><div><dt>Created by</dt><dd>{current.createdBy}</dd></div><div><dt>Assigned to</dt><dd>{current.assignee ?? 'Awaiting assignment'}</dd></div><div><dt>Created</dt><dd>{formatDate(current.createdAt)}</dd></div></dl>
            <TicketComments token={token} ticket={current} currentUser={currentUser} onPosted={() => setHistoryVersion((version) => version + 1)} />
            {onAssign && <TicketAssign ticket={current} currentUser={currentUser} assignees={assignees} onAssign={onAssign} onAssigned={setCurrent} departments={departments} onUpdate={onUpdate} />}
            <TicketHistory token={token} ticket={current} refreshKey={historyVersion} />
            {error && <p className="settings-feedback settings-feedback--error" role="alert">{error}</p>}
            {(canResolve || canEdit || canDelete) && (
              <div className="detail-admin-actions">
                {canResolve && (isResolved
                  ? <button className="button button-quiet" disabled={isChangingStatus} onClick={() => void changeStatus('open')}><RotateCcw size={15} /> {isChangingStatus ? 'Reopening…' : 'Reopen'}</button>
                  : <button className="button button-success" disabled={isChangingStatus} onClick={() => void changeStatus('resolved')}><CheckCircle2 size={15} /> {isChangingStatus ? 'Resolving…' : 'Mark as resolved'}</button>)}
                {canEdit && <button className="button button-quiet" onClick={() => setIsEditing(true)}><Pencil size={15} /> Edit</button>}
                {canDelete && <ConfirmButton className="button button-danger" confirmLabel="Yes, delete" onConfirm={remove}><Trash2 size={15} /> Delete</ConfirmButton>}
              </div>
            )}
            <button className="button button-primary detail-close-button" onClick={onClose}>Done</button>
          </>
        )}
      </aside>
    </ModalBackdrop>
  );
}
