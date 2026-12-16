import { useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import { PageFooter } from './components/layout/PageFooter';
import { Sidebar } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { CreateTicketModal } from './components/tickets/CreateTicketModal';
import { TicketDetail } from './components/tickets/TicketDetail';
import { useAssignees, useDepartments, useNotice, usePageRouting, useSession, useWorkspace } from './hooks';
import type { PriorityFilter, StatusFilter, Ticket, TicketInput } from './models';
import { ActivityPage } from './pages/ActivityPage';
import { DepartmentsPage } from './pages/DepartmentsPage';
import { KnowledgePage } from './pages/KnowledgePage';
import { LoadingScreen } from './pages/LoadingScreen';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { SettingsPage } from './pages/SettingsPage';
import { TicketsManagePage, type TicketsView } from './pages/TicketsManagePage';
import { UsersPage } from './pages/UsersPage';
import { can } from './policies/permissions';
import { canOpenPage, pageLabel, type PageId } from './routes/pages';
import { getTicket, updateUserProfile } from './services';
import { errorMessage, filterTickets } from './utils';

function App() {
  const { session, isBooting, authError, clearAuthError, signIn, signOut, replaceUser } = useSession();
  const workspace = useWorkspace(session);
  const { departments, error: departmentsError, addDepartment, editDepartment, removeDepartment, reload: reloadDepartments } = useDepartments(session?.token);
  const { notice, flash, clear: clearNotice } = useNotice();
  const canAssign = Boolean(session && can(session.user.role, 'ticket:assign'));
  const { assignees, error: assigneesError, isLoading: isLoadingAssignees } = useAssignees(session?.token, Boolean(session));

  const { page: routePage, ticketId, navigate: setActivePage, openTicket, closeTicket, reset: resetPage } = usePageRouting(Boolean(session), !isBooting);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [priorityFilter, setPriorityFilter] = useState<PriorityFilter>('all');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  // A ticket opened straight from its URL that isn't in the loaded list.
  const [fetchedTicket, setFetchedTicket] = useState<Ticket | null>(null);
  const [detailStartsEditing, setDetailStartsEditing] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const { tickets } = workspace;
  // The open ticket comes from the URL. Prefer the list so changes made by others show up.
  const listedTicket = ticketId ? tickets.find((item) => String(item.recordId) === ticketId) : undefined;
  const selectedTicket = ticketId
    ? listedTicket ?? (fetchedTicket && String(fetchedTicket.recordId) === ticketId ? fetchedTicket : null)
    : null;

  useEffect(() => {
    if (!session || !ticketId || listedTicket || !workspace.hasLoaded) return undefined;
    let cancelled = false;
    getTicket(session.token, session.user, ticketId)
      .then((found) => { if (!cancelled) setFetchedTicket(found); })
      .catch((error) => {
        if (cancelled) return;
        flash(error instanceof Error && /unavailable|reach/i.test(error.message)
          ? error.message
          : 'That ticket does not exist or you do not have access to it.');
        closeTicket();
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.token, ticketId, listedTicket, workspace.hasLoaded]);
  const filteredTickets = useMemo(
    () => filterTickets(tickets, query, statusFilter, priorityFilter, departmentFilter),
    [tickets, query, statusFilter, priorityFilter, departmentFilter],
  );

  if (isBooting) return <LoadingScreen />;
  if (!session) {
    return (
      <LoginPage
        initialError={authError}
        departments={departments}
        departmentsError={departmentsError}
        onReloadDepartments={() => void reloadDepartments()}
        onAuthenticated={signIn}
        onClearError={clearAuthError}
      />
    );
  }

  const { user, token } = session;
  const seesEveryRequest = can(user.role, 'ticket:viewAll');
  // Never render a page the role isn't allowed to open.
  const activePage: PageId = routePage === 'Tickets' && seesEveryRequest ? 'All tickets' : routePage;
  const page: PageId = canOpenPage(user.role, activePage) ? activePage : 'Overview';
  const pageTickets = seesEveryRequest
    ? filteredTickets
    : filteredTickets.filter((ticket) => (
      String(ticket.createdById) === String(user.id)
      || String(ticket.assigneeId) === String(user.id)
    ));
  const ticketCount = seesEveryRequest
    ? tickets.length
    : tickets.filter((ticket) => (
      String(ticket.createdById) === String(user.id)
      || String(ticket.assigneeId) === String(user.id)
    )).length;

  function navigate(next: PageId) {
    // These pages list departments, so re-read them in case an admin changed them.
    if (next === 'Settings' || next === 'Users' || next === 'Departments') void reloadDepartments();
    setActivePage(next);
    setSidebarOpen(false);
  }

  function handleSignOut() {
    signOut();
    resetPage();
    setQuery('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setDepartmentFilter('all');
    clearNotice();
  }

  async function saveProfile(input: { name: string; department: string }) {
    const updatedUser = await updateUserProfile(token, input);
    replaceUser(updatedUser);
    workspace.renameOwner(user.id, updatedUser.name);
  }

  async function createTicket(input: TicketInput) {
    setIsSubmittingTicket(true);
    try {
      const { warning } = await workspace.addTicket(input, assignees);
      setStatusFilter('all');
      setQuery('');
      setIsCreateOpen(false);
      setActivePage(seesEveryRequest ? 'All tickets' : 'Tickets');
      flash(warning ?? 'Your ticket has been created.');
    } catch (error) {
      flash(errorMessage(error));
    } finally {
      setIsSubmittingTicket(false);
    }
  }

  async function updateTicket(ticket: Ticket, updates: Parameters<typeof workspace.editTicket>[1]) {
    const updated = await workspace.editTicket(ticket, updates);
    const onlyStatus = Object.keys(updates).length === 1 && updates.status !== undefined;
    flash(onlyStatus ? (updates.status === 'resolved' ? 'Request marked as resolved.' : 'Request reopened.') : 'Ticket updated.');
    return updated;
  }

  async function assignFromQueue(ticket: Ticket, assignee: Parameters<typeof workspace.assign>[1]) {
    const updated = await workspace.assign(ticket, assignee);
    flash(`Assigned to ${assignee.name}.`);
    return updated;
  }

  async function deleteTicket(ticket: Ticket) {
    await workspace.removeTicket(ticket);
    flash('Ticket deleted.');
  }

  function openCreateTicket() {
    // Re-read departments so the form always shows what admins have stored.
    void reloadDepartments();
    setIsCreateOpen(true);
  }

  function selectTicket(ticket: Ticket) {
    openTicket(ticket.recordId ?? ticket.id.replace(/\D/g, ''));
  }

  function viewTicket(ticket: Ticket) {
    setDetailStartsEditing(false);
    selectTicket(ticket);
  }

  function editTicketFromTable(ticket: Ticket) {
    setDetailStartsEditing(true);
    selectTicket(ticket);
  }

  async function deleteTicketFromTable(ticket: Ticket) {
    try {
      await deleteTicket(ticket);
    } catch (error) {
      flash(errorMessage(error));
    }
  }

  function renderPage() {
    switch (page) {
      case 'Knowledge base':
        return <KnowledgePage onCreate={() => openCreateTicket()} />;
      case 'Activity':
        return <ActivityPage token={token} user={user} tickets={filteredTickets} onSelect={selectTicket} onCreate={() => openCreateTicket()} onNotice={flash} />;
      case 'Settings':
        return <SettingsPage user={user} departments={departments} onSave={saveProfile} />;
      case 'Users':
        return (
          <UsersPage
            token={token}
            currentUser={user}
            departments={departments}
            onNotice={flash}
            onSelfUpdated={replaceUser}
          />
        );
      case 'Departments':
        return (
          <DepartmentsPage
            departments={departments}
            tickets={tickets}
            onAdd={(name) => addDepartment(token, name)}
            onRename={async (name, newName) => {
              await editDepartment(token, name, newName);
              // Tickets and users carry the department name, so refresh them too.
              void workspace.reload();
            }}
            onRemove={(name) => removeDepartment(token, name)}
            onNotice={flash}
          />
        );
      case 'Tickets':
      case 'All tickets': {
        const view: TicketsView = page === 'All tickets' ? 'all' : 'own';
        return (
          <TicketsManagePage
            user={user}
            view={view}
            tickets={pageTickets}
            query={query}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            priorityFilter={priorityFilter}
            setPriorityFilter={setPriorityFilter}
            departmentFilter={departmentFilter}
            setDepartmentFilter={setDepartmentFilter}
            departments={departments}
            onView={viewTicket}
            onEdit={editTicketFromTable}
            onDelete={(ticket) => void deleteTicketFromTable(ticket)}
            onCreate={() => openCreateTicket()}
            onBack={() => setActivePage('Overview')}
            queue={canAssign ? {
              tickets: tickets.filter((ticket) => ticket.assigneeId == null && (ticket.status === 'open' || ticket.status === 'in_progress')),
              assignees,
              departments,
              onAssign: assignFromQueue,
              onUpdate: updateTicket,
            } : undefined}
          />
        );
      }
      default:
        return (
          <OverviewPage
            user={user}
            tickets={tickets}
            recentTickets={filteredTickets.slice(0, 5)}
            summary={workspace.summary}
            query={query}
            statusFilter={statusFilter}
            setStatusFilter={setStatusFilter}
            onSelect={selectTicket}
            onViewAll={() => setActivePage(seesEveryRequest ? 'All tickets' : 'Tickets')}
            onCreate={() => openCreateTicket()}
            onNotice={flash}
          />
        );
    }
  }

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <Sidebar
        user={user}
        activePage={page}
        ticketCount={ticketCount}
        isOpen={sidebarOpen}
        onNavigate={navigate}
        onClose={() => setSidebarOpen(false)}
      />

      <main className="main-area">
        <Topbar
          user={user}
          pageTitle={pageLabel(page, user.role)}
          tickets={tickets}
          query={query}
          onQueryChange={setQuery}
          onOpenMenu={() => setSidebarOpen(true)}
          onSelectTicket={selectTicket}
          onSignOut={handleSignOut}
        />

        <div className="page-content">
          {notice && <div className="toast" role="status"><Check size={17} />{notice}<button className="toast-close" aria-label="Dismiss notification" onClick={clearNotice}><X size={16} /></button></div>}
          {workspace.loadError && (
            <div className="auth-error admin-error" role="alert">
              {workspace.loadError} <button className="text-button" onClick={() => void workspace.reload()}>Retry</button>
            </div>
          )}
          {renderPage()}
          <PageFooter onHelp={() => setActivePage('Knowledge base')} />
        </div>
      </main>

      {isCreateOpen && (
        <CreateTicketModal
          departments={departments}
          assignees={assignees}
          assigneesError={assigneesError}
          isLoadingAssignees={isLoadingAssignees}
          currentUserId={user.id}
          isSubmitting={isSubmittingTicket}
          onClose={() => setIsCreateOpen(false)}
          onCreate={(input) => void createTicket(input)}
        />
      )}
      {selectedTicket && (
        <TicketDetail
          ticket={selectedTicket}
          token={token}
          currentUser={user}
          assignees={assignees}
          onAssign={canAssign ? workspace.assign : undefined}
          departments={departments}
          canResolve={can(user.role, 'ticket:resolve')}
          startEditing={detailStartsEditing}
          canEdit={can(user.role, 'ticket:edit')}
          canDelete={can(user.role, 'ticket:delete')}
          onUpdate={updateTicket}
          onDelete={deleteTicket}
          onClose={() => { closeTicket(); setDetailStartsEditing(false); }}
        />
      )}
    </div>
  );
}

export default App;
