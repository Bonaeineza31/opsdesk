import { useState, type FormEvent } from 'react';
import { Save, UserPlus, X } from 'lucide-react';
import type { ApiUser, UserInput, UserRole, UserUpdate } from '../../models';
import { errorMessage } from '../../utils';
import { ModalBackdrop } from '../common/ModalBackdrop';

interface UserFormModalProps {
  /** When set, the form edits this user; otherwise it creates a new one. */
  user?: ApiUser;
  departments: string[];
  /** Admins can't change their own role, so the role field is locked for their own row. */
  isSelf?: boolean;
  onClose: () => void;
  onSubmit: (input: UserInput | UserUpdate) => Promise<void>;
}

const ROLE_OPTIONS: { value: UserRole; label: string }[] = [
  { value: 'employee', label: 'Employee' },
  { value: 'support_staff', label: 'Support staff' },
  { value: 'admin', label: 'Admin' },
];

export function UserFormModal({ user, departments, isSelf = false, onClose, onSubmit }: UserFormModalProps) {
  const isEdit = Boolean(user);
  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>(user?.role ?? 'employee');
  const [department, setDepartment] = useState(user?.department ?? departments[0] ?? '');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const departmentOptions = user && !departments.includes(user.department) ? [user.department, ...departments] : departments;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    try {
      const base = { name: name.trim(), email: email.trim(), role, department };
      await onSubmit(isEdit ? { ...base, ...(password ? { password } : {}) } : { ...base, password });
      onClose();
    } catch (saveError) {
      setError(errorMessage(saveError));
      setIsSaving(false);
    }
  }

  return (
    <ModalBackdrop onClose={onClose}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="user-form-title">
        <div className="modal-heading">
          <div className="modal-icon"><UserPlus size={19} /></div>
          <button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
          <h2 id="user-form-title">{isEdit ? 'Edit user' : 'Add a user'}</h2>
          <p>{isEdit ? 'Update this person’s details, role or password.' : 'Create an account and choose what they can do.'}</p>
        </div>
        <form className="ticket-form" onSubmit={submit}>
          {error && <div className="auth-error" role="alert">{error}</div>}
          <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} /></label>
          <label>Email address<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>
          <label>{isEdit ? 'New password' : 'Password'}<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required={!isEdit} minLength={6} placeholder={isEdit ? 'Leave blank to keep the current password' : 'At least 6 characters'} autoComplete="new-password" /></label>
          <div className="form-row">
            <label>Role<select value={role} onChange={(event) => setRole(event.target.value as UserRole)} disabled={isSelf}>{ROLE_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
            <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)} required disabled={!departmentOptions.length}>{departmentOptions.length ? departmentOptions.map((item) => <option key={item}>{item}</option>) : <option value="">Add a department first</option>}</select></label>
          </div>
          <div className="modal-actions">
            <button type="button" className="button button-quiet" onClick={onClose} disabled={isSaving}>Cancel</button>
            <button type="submit" className="button button-primary" disabled={isSaving}><Save size={15} /> {isSaving ? 'Saving…' : isEdit ? 'Save changes' : 'Create user'}</button>
          </div>
        </form>
      </section>
    </ModalBackdrop>
  );
}
