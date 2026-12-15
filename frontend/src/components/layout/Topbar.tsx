import { Bell, LogOut, Menu, Search } from 'lucide-react';
import type { ApiUser, Ticket } from '../../models';
import { formatDate, roleLabel, userInitials } from '../../utils';

interface TopbarProps {
  user: ApiUser;
  pageTitle: string;
  tickets: Ticket[];
  query: string;
  onQueryChange: (value: string) => void;
  onOpenMenu: () => void;
  onSelectTicket: (ticket: Ticket) => void;
  onSignOut: () => void;
}

export function Topbar({ user, pageTitle, tickets, query, onQueryChange, onOpenMenu, onSelectTicket, onSignOut }: TopbarProps) {
  const notifications = tickets
    .filter((ticket) => (
      String(ticket.createdById) === String(user.id)
      || String(ticket.assigneeId) === String(user.id)
    ))
    .slice(0, 4);

  return (
    <header className="topbar">
      <button className="icon-button mobile-menu" aria-label="Open menu" onClick={onOpenMenu}><Menu size={21} /></button>
      <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{pageTitle}</strong></div>
      <div className="topbar-actions">
        <label className="global-search">
          <Search size={16} />
          <input aria-label="Search tickets" placeholder="Search anything..." value={query} onChange={(event) => onQueryChange(event.target.value)} />
          <kbd>⌘ K</kbd>
        </label>

        <div className="hover-menu">
          <button className="icon-button notification-button" aria-label="Notifications" aria-haspopup="true">
            <Bell size={19} />{notifications.length > 0 && <i />}
          </button>
          <div className="hover-card notifications-card" role="menu">
            <strong className="hover-card-title">Notifications</strong>
            {notifications.length === 0 ? (
              <p className="hover-card-empty">You’re all caught up.</p>
            ) : (
              <ul>
                {notifications.map((ticket) => (
                  <li key={ticket.id}>
                    <div className="notification-item" role="menuitem" tabIndex={0} onClick={() => onSelectTicket(ticket)} onKeyDown={(event) => { if (event.key === 'Enter') onSelectTicket(ticket); }}>
                      <span>{ticket.title}</span>
                      <small>{String(ticket.assigneeId) === String(user.id) && String(ticket.createdById) !== String(user.id) ? 'Assigned to you' : 'Your request'} · {ticket.id} · {ticket.status.replace('_', ' ')} · {formatDate(ticket.createdAt)}</small>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <span className="topbar-divider" />

        <div className="hover-menu">
          <button className="avatar avatar--top avatar-button" aria-label="Account menu" aria-haspopup="true">{userInitials(user.name)}</button>
          <div className="hover-card account-card" role="menu">
            <div className="account-card-head">
              <div className="avatar avatar--top">{userInitials(user.name)}</div>
              <div><strong>{user.name}</strong><span>{user.email}</span><small>{roleLabel(user.role)}</small></div>
            </div>
            <button className="account-logout" onClick={onSignOut}><LogOut size={15} /> Log out</button>
          </div>
        </div>

        <button className="icon-button topbar-logout" aria-label="Sign out of OpsDesk" title="Log out" onClick={onSignOut}><LogOut size={18} /></button>
      </div>
    </header>
  );
}
