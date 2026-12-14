import { useState, type FormEvent } from 'react';
import { Building2, Plus } from 'lucide-react';
import { PageHeader } from '../components/common/PageHeader';
import type { Ticket } from '../models';
import { errorMessage } from '../utils';

interface DepartmentsPageProps {
  departments: string[];
  tickets: Ticket[];
  onAdd: (name: string) => Promise<void>;
  onNotice: (message: string) => void;
}

/** Admin-only: see the departments and add new ones. */
export function DepartmentsPage({ departments, tickets, onAdd, onNotice }: DepartmentsPageProps) {
  const [name, setName] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError('');
    try {
      await onAdd(name.trim());
      onNotice(`Department “${name.trim()}” added.`);
      setName('');
    } catch (addError) {
      setError(errorMessage(addError));
    } finally {
      setIsSaving(false);
    }
  }

  const ticketCount = (department: string) => tickets.filter((ticket) => ticket.department === department).length;

  return (
    <section className="admin-page">
      <PageHeader eyebrow="ADMINISTRATION" title="Departments" subtitle="Departments appear in ticket forms, profiles and the dashboard." />
      <div className="settings-grid">
        <section className="panel settings-account-panel">
          <div className="settings-panel-heading">
            <span className="settings-icon"><Plus size={18} /></span>
            <div><h2>Add a department</h2><p>New departments are available to everyone straight away.</p></div>
          </div>
          <form className="settings-form" onSubmit={submit}>
            <label>Department name<input value={name} onChange={(event) => setName(event.target.value)} required maxLength={64} placeholder="e.g. Legal" /></label>
            {error && <p className="settings-feedback settings-feedback--error" role="alert">{error}</p>}
            <div className="settings-form-actions"><span />
              <button className="button button-primary" disabled={isSaving || !name.trim()}><Plus size={15} /> {isSaving ? 'Adding…' : 'Add department'}</button>
            </div>
          </form>
        </section>
        <section className="panel settings-profile-panel">
          <div className="settings-panel-heading">
            <span className="settings-icon"><Building2 size={18} /></span>
            <div><h2>All departments</h2><p>{departments.length} in this workspace</p></div>
          </div>
          <ul className="department-list">
            {departments.map((department) => (
              <li key={department}><span>{department}</span><small>{ticketCount(department)} request{ticketCount(department) === 1 ? '' : 's'}</small></li>
            ))}
          </ul>
        </section>
      </div>
    </section>
  );
}
