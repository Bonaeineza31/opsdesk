import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { ConfirmButton } from '../components/common/ConfirmButton';
import { PageHeader } from '../components/common/PageHeader';
import { UserFormModal } from '../components/users/UserFormModal';
import { useUsers } from '../hooks';
import type { ApiUser, UserInput, UserUpdate } from '../models';
import { errorMessage, roleLabel, userInitials } from '../utils';

interface UsersPageProps {
  token: string;
  currentUser: ApiUser;
  departments: string[];
  onNotice: (message: string) => void;
  /** Called after the signed-in admin edits their own record. */
  onSelfUpdated: (user: ApiUser) => void;
}

/** Admin-only: create, read, update and delete every user. */
export function UsersPage({ token, currentUser, departments, onNotice, onSelfUpdated }: UsersPageProps) {
  const { users, isLoading, error, reload, add, edit, remove } = useUsers(token);
  const [editing, setEditing] = useState<ApiUser | 'new' | null>(null);

  async function save(input: UserInput | UserUpdate) {
    if (editing === 'new') {
      await add(input as UserInput);
      onNotice('User created.');
    } else if (editing) {
      const updated = await edit(editing.id, input as UserUpdate);
      if (String(updated.id) === String(currentUser.id)) onSelfUpdated(updated);
      onNotice('User updated.');
    }
  }

  async function removeUser(user: ApiUser) {
    try {
      await remove(user.id);
      onNotice(`${user.name} was deleted.`);
    } catch (deleteError) {
      onNotice(errorMessage(deleteError));
    }
  }

  return (
    <section className="admin-page">
      <PageHeader
        eyebrow="ADMINISTRATION"
        title="Users"
        subtitle="Add people, change their role or department, and remove accounts."
        action={<button className="button button-primary new-ticket-button" onClick={() => setEditing('new')}><Plus size={17} /> Add user</button>}
      />
      <section className="panel">
        <div className="panel-heading tickets-heading">
          <div><div className="title-inline"><h2>All users</h2><span className="count-pill">{users.length}</span></div><p>Everyone with access to this workspace.</p></div>
        </div>
        {error && <div className="auth-error admin-error" role="alert">{error} <button className="text-button" onClick={() => void reload()}>Retry</button></div>}
        <div className="table-wrap">
          <table>
            <thead><tr><th>USER</th><th>ROLE</th><th>DEPARTMENT</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {users.length ? users.map((user) => {
                const isSelf = String(user.id) === String(currentUser.id);
                return (
                  <tr key={user.id} className="static-row">
                    <td><div className="request-cell"><span className="avatar user-avatar">{userInitials(user.name)}</span><div className="request-copy"><strong>{user.name}{isSelf ? ' (you)' : ''}</strong><span>{user.email}</span></div></div></td>
                    <td><span className={`role-badge role-${user.role}`}>{roleLabel(user.role)}</span></td>
                    <td><span className="department-cell">{user.department}</span></td>
                    <td>
                      <div className="row-actions">
                        <button className="action-button" aria-label={`Edit ${user.name}`} onClick={() => setEditing(user)}><Pencil size={14} /> Edit</button>
                        <ConfirmButton className="action-button action-button--danger" ariaLabel={`Delete ${user.name}`} disabled={isSelf} onConfirm={() => removeUser(user)}><Trash2 size={14} /> Delete</ConfirmButton>
                      </div>
                    </td>
                  </tr>
                );
              }) : <tr><td className="empty-row" colSpan={4}>{isLoading ? 'Loading users…' : 'No users yet.'}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {editing && (
        <UserFormModal
          user={editing === 'new' ? undefined : editing}
          isSelf={editing !== 'new' && String(editing.id) === String(currentUser.id)}
          departments={departments}
          onClose={() => setEditing(null)}
          onSubmit={save}
        />
      )}
    </section>
  );
}
