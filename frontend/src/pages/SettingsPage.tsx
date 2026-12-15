import { useState, type FormEvent } from 'react';
import { Check, Save, Settings, ShieldCheck, UserRound } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import type { ApiUser } from '../models';
import { errorMessage, roleLabel, userInitials } from '../utils';

interface SettingsPageProps {
  user: ApiUser;
  departments: string[];
  onSave: (input: { name: string; department: string }) => Promise<void>;
}

export function SettingsPage({ user, departments, onSave }: SettingsPageProps) {
  const [name, setName] = useState(user.name);
  const [department, setDepartment] = useState(user.department);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setMessage('');
    setError('');
    try {
      await onSave({ name: name.trim(), department });
      setMessage('Your profile has been saved.');
    } catch (saveError) {
      setError(errorMessage(saveError));
    } finally {
      setIsSaving(false);
    }
  }

  const departmentOptions = departments.includes(user.department) ? departments : [user.department, ...departments];

  return (
    <section className="settings-page">
      <PageHeader eyebrow="PERSONAL PREFERENCES" title="Settings" subtitle="Manage the profile details used in your OpsDesk workspace." />
      <div className="settings-grid">
        <section className="panel settings-account-panel">
          <div className="settings-panel-heading">
            <span className="settings-icon"><UserRound size={18} /></span>
            <div><h2>Account</h2><p>Your sign-in and access details</p></div>
          </div>
          <div className="settings-user-summary">
            <span className="avatar settings-avatar">{userInitials(user.name)}</span>
            <div><strong>{user.name}</strong><span>{roleLabel(user.role)}</span></div>
          </div>
          <dl className="settings-account-details">
            <div><dt>Email address</dt><dd>{user.email}</dd></div>
            <div><dt>Access role</dt><dd>{roleLabel(user.role)}</dd></div>
          </dl>
        </section>
        <section className="panel settings-profile-panel">
          <div className="settings-panel-heading">
            <span className="settings-icon"><Settings size={18} /></span>
            <div><h2>Profile details</h2><p>Update how your profile appears to your team</p></div>
          </div>
          <form className="settings-form" onSubmit={submit}>
            <label>Full name<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} /></label>
            <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)}>{departmentOptions.map((item) => <option key={item}>{item}</option>)}</select></label>
            {error && <p className="settings-feedback settings-feedback--error" role="alert">{error}</p>}
            {message && <p className="settings-feedback" role="status"><Check size={15} />{message}</p>}
            <div className="settings-form-actions"><span><ShieldCheck size={14} /> Changes are saved to your account.</span><button className="button button-primary" disabled={isSaving}><Save size={15} />{isSaving ? 'Saving…' : 'Save changes'}</button></div>
          </form>
        </section>
      </div>
    </section>
  );
}
