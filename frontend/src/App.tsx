import { useEffect, useMemo, useState, type CSSProperties, type FormEvent, type ReactNode } from 'react';
import {
  Activity,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Bell,
  BookOpen,
  Check,
  ChevronDown,
  CircleHelp,
  Clock3,
  FileText,
  Filter,
  Headphones,
  LayoutDashboard,
  LogOut,
  LifeBuoy,
  Laptop,
  Menu,
  Plus,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Ticket as TicketIcon,
  UserRound,
  X,
} from 'lucide-react';
import {
  createTicket as createTicketRequest,
  getCurrentUser,
  getDashboardSummary,
  getTickets,
  login,
  registerEmployee,
  updateUserProfile,
  type ApiUser,
  type AuthenticatedSession,
  type DashboardSummary,
} from './api';
import {
  filterTickets,
  formatDate,
  formatTicketId,
  getTicketActivity,
  getWeeklyTicketActivity,
  getTicketCounts,
  type Priority,
  type StatusFilter,
  type Ticket,
  type TicketStatus,
} from './data';

type Page = 'Overview' | 'My tickets' | 'Activity' | 'Knowledge base' | 'Settings';

const departments = ['IT', 'Operations', 'Fleet', 'Finance', 'HR', 'Customer Support'];

async function loadWorkspace(session: AuthenticatedSession): Promise<{
  tickets: Ticket[];
  summary: DashboardSummary | null;
}> {
  const summaryRequest = session.user.role === 'employee'
    ? Promise.resolve(null)
    : getDashboardSummary(session.token);
  const [tickets, summary] = await Promise.all([
    getTickets(session.token, session.user),
    summaryRequest,
  ]);
  return { tickets, summary };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.';
}

function userInitials(name: string): string {
  return name.split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase();
}

function roleLabel(role: ApiUser['role']): string {
  return role === 'support_staff' ? 'Support staff' : role[0].toUpperCase() + role.slice(1);
}

function donutStyle(total: number, values: DashboardSummary['by_status']): CSSProperties {
  if (!total) return { background: '#e8e9ef' };
  const open = (values.open / total) * 100;
  const inProgress = open + (values.in_progress / total) * 100;
  const resolved = inProgress + (values.resolved / total) * 100;
  return {
    background: `conic-gradient(#7964e8 0 ${open}%, #54a0ee ${open}% ${inProgress}%, #4fc4a0 ${inProgress}% ${resolved}%, #e8e9ef ${resolved}% 100%)`,
  };
}

function linePath(values: number[], maximum: number): string {
  const lastIndex = values.length - 1;
  return values.map((value, index) => {
    const x = (index / lastIndex) * 640;
    const y = 140 - (value / maximum) * 130;
    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');
}

function App() {
  const [session, setSession] = useState<AuthenticatedSession | null>(null);
  const [isBooting, setIsBooting] = useState(true);
  const [authError, setAuthError] = useState('');
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [summary, setSummary] = useState<DashboardSummary | null>(null);
  const [activePage, setActivePage] = useState<Page>('Overview');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isSubmittingTicket, setIsSubmittingTicket] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    const restoreSession = async () => {
      const token = window.localStorage.getItem('opsdesk_token');
      if (!token) {
        setIsBooting(false);
        return;
      }

      try {
        const user = await getCurrentUser(token);
        const restoredSession = { token, user };
        const workspace = await loadWorkspace(restoredSession);
        if (cancelled) return;
        setSession(restoredSession);
        setTickets(workspace.tickets);
        setSummary(workspace.summary);
      } catch (error) {
        window.localStorage.removeItem('opsdesk_token');
        if (!cancelled) setAuthError(errorMessage(error));
      } finally {
        if (!cancelled) setIsBooting(false);
      }
    };

    void restoreSession();
    return () => { cancelled = true; };
  }, []);

  async function completeLogin(nextSession: AuthenticatedSession) {
    const workspace = await loadWorkspace(nextSession);
    window.localStorage.setItem('opsdesk_token', nextSession.token);
    setSession(nextSession);
    setTickets(workspace.tickets);
    setSummary(workspace.summary);
    setAuthError('');
  }

  function signOut() {
    window.localStorage.removeItem('opsdesk_token');
    setSession(null);
    setTickets([]);
    setSummary(null);
    setActivePage('Overview');
    setQuery('');
    setNotice('');
  }

  async function saveProfile(input: { name: string; department: string }) {
    if (!session) throw new Error('Please sign in again before updating your profile.');
    const updatedUser = await updateUserProfile(session.token, input);
    setSession((current) => current ? { ...current, user: updatedUser } : current);
    setTickets((current) => current.map((ticket) => (
      String(ticket.createdById) === String(session.user.id)
        ? { ...ticket, createdBy: updatedUser.name }
        : ticket
    )));
  }

  const todayLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date()).toUpperCase();
  const counts = useMemo(() => getTicketCounts(tickets), [tickets]);
  const weeklyActivity = useMemo(() => getWeeklyTicketActivity(tickets), [tickets]);
  const chartMaximum = Math.max(4, ...weeklyActivity.flatMap((day) => [day.created, day.resolved]));
  const createdLine = linePath(weeklyActivity.map((day) => day.created), chartMaximum);
  const resolvedLine = linePath(weeklyActivity.map((day) => day.resolved), chartMaximum);
  const createdArea = `${createdLine} L 640 150 L 0 150 Z`;
  const filteredTickets = useMemo(
    () => filterTickets(tickets, query, statusFilter),
    [tickets, query, statusFilter],
  );

  async function createTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    if (!session) {
      setNotice('Please sign in again before creating a request.');
      return;
    }

    setIsSubmittingTicket(true);
    try {
      const newTicket = await createTicketRequest(session.token, session.user, {
        title: String(formData.get('title')).trim(),
        description: String(formData.get('description')).trim(),
        department: String(formData.get('department')),
        priority: String(formData.get('priority')) as Priority,
      });
      setTickets((current) => [newTicket, ...current]);
      setStatusFilter('all');
      setQuery('');
      setIsCreateOpen(false);
      setActivePage('My tickets');
      setNotice('Your ticket has been created.');
      if (session.user.role !== 'employee') {
        try {
          setSummary(await getDashboardSummary(session.token));
        } catch (error) {
          setNotice(`Request saved, but dashboard refresh failed: ${errorMessage(error)}`);
        }
      }
      window.setTimeout(() => setNotice(''), 3500);
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      setIsSubmittingTicket(false);
    }
  }

  if (isBooting) return <LoadingScreen />;
  if (!session) {
    return <LoginScreen
      initialError={authError}
      onAuthenticated={completeLogin}
      onClearError={() => setAuthError('')}
    />;
  }

  const user = session.user;
  const displayedTickets = activePage === 'My tickets'
    ? filteredTickets.filter((ticket) => String(ticket.createdById) === String(user.id))
    : filteredTickets;
  const statusCounts = summary?.by_status ?? counts;
  const totalTickets = summary?.total_tickets ?? tickets.length;
  const unresolvedTickets = summary?.unresolved_tickets ?? counts.open + counts.in_progress;
  const resolvedTickets = summary?.resolved_tickets ?? counts.resolved + counts.closed;
  const userTicketCount = tickets.filter((ticket) => ticket.createdBy === user.name).length;

  return (
    <div className="app-shell">
      {sidebarOpen && <button className="sidebar-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
      <aside className={`sidebar ${sidebarOpen ? 'sidebar--open' : ''}`}>
        <div className="brand">
          <div className="brand-mark"><Headphones size={20} strokeWidth={2.5} /></div>
          <span>ops<span>desk</span></span>
          <button className="icon-button sidebar-close" aria-label="Close menu" onClick={() => setSidebarOpen(false)}><X size={18} /></button>
        </div>

        <div className="workspace-switcher">
          <div className="workspace-avatar">A</div>
          <div className="workspace-copy"><strong>AC Mobility</strong><span>Support workspace</span></div>
          <ChevronDown size={16} className="muted-icon" />
        </div>

        <div className="nav-label">WORKSPACE</div>
        <nav className="primary-nav" aria-label="Main navigation">
          <NavItem icon={<LayoutDashboard size={18} />} label="Overview" active={activePage === 'Overview'} onClick={() => { setActivePage('Overview'); setSidebarOpen(false); }} />
          <NavItem icon={<TicketIcon size={18} />} label="My tickets" count={userTicketCount.toString()} active={activePage === 'My tickets'} onClick={() => { setActivePage('My tickets'); setSidebarOpen(false); }} />
          <NavItem icon={<BookOpen size={18} />} label="Knowledge base" active={activePage === 'Knowledge base'} onClick={() => { setActivePage('Knowledge base'); setSidebarOpen(false); }} />
        </nav>

        <div className="nav-label tools-label">YOUR TOOLS</div>
        <nav className="primary-nav" aria-label="Tools">
          <NavItem icon={<Activity size={18} />} label="Activity" active={activePage === 'Activity'} onClick={() => { setActivePage('Activity'); setSidebarOpen(false); }} />
          <NavItem icon={<Settings size={18} />} label="Settings" active={activePage === 'Settings'} onClick={() => { setActivePage('Settings'); setSidebarOpen(false); }} />
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><LifeBuoy size={17} /></div>
            <strong>Need a hand?</strong>
            <p>Our support team is always happy to help.</p>
            <button onClick={() => setActivePage('Knowledge base')}>Visit help center <ArrowRight size={14} /></button>
          </div>
          <button className="profile-button" onClick={signOut} title="Sign out">
            <div className="avatar avatar--profile">{userInitials(user.name)}</div>
            <div className="profile-copy"><strong>{user.name}</strong><span>{roleLabel(user.role)} · Sign out</span></div>
            <MoreDots />
          </button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <button className="icon-button mobile-menu" aria-label="Open menu" onClick={() => setSidebarOpen(true)}><Menu size={21} /></button>
          <div className="breadcrumb"><span>Workspace</span><span className="crumb-slash">/</span><strong>{activePage}</strong></div>
          <div className="topbar-actions">
            <label className="global-search">
              <Search size={16} />
              <input aria-label="Search tickets" placeholder="Search anything..." value={query} onChange={(event) => setQuery(event.target.value)} />
              <kbd>⌘ K</kbd>
            </label>
            <div className="hover-menu">
              <button className="icon-button notification-button" aria-label="Notifications" aria-haspopup="true">
                <Bell size={19} />{tickets.length > 0 && <i />}
              </button>
              <div className="hover-card notifications-card" role="menu">
                <strong className="hover-card-title">Notifications</strong>
                {tickets.length === 0 ? (
                  <p className="hover-card-empty">You’re all caught up.</p>
                ) : (
                  <ul>
                    {tickets.slice(0, 4).map((ticket) => (
                      <li key={ticket.id}>
                        <div className="notification-item" role="menuitem" tabIndex={0} onClick={() => setSelectedTicket(ticket)} onKeyDown={(event) => { if (event.key === 'Enter') setSelectedTicket(ticket); }}>
                          <span>{ticket.title}</span>
                          <small>{ticket.id} · {ticket.status.replace('_', ' ')} · {formatDate(ticket.createdAt)}</small>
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
                <button className="account-logout" onClick={signOut}><LogOut size={15} /> Log out</button>
              </div>
            </div>
            <button className="icon-button topbar-logout" aria-label="Sign out of OpsDesk" title="Log out" onClick={signOut}><LogOut size={18} /></button>
          </div>
        </header>

        <div className="page-content">
          {notice && <div className="toast" role="status"><Check size={17} />{notice}<button className="toast-close" aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={16} /></button></div>}
          {activePage === 'Knowledge base' ? (
            <KnowledgeBase onCreate={() => setIsCreateOpen(true)} />
          ) : activePage === 'Activity' ? (
            <ActivityPage
              tickets={filteredTickets}
              onSelect={setSelectedTicket}
              onCreate={() => setIsCreateOpen(true)}
            />
          ) : activePage === 'Settings' ? (
            <SettingsPage user={user} onSave={saveProfile} />
          ) : (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow"><span className="eyebrow-dot" /> {todayLabel}</div>
                  <h1>{activePage === 'Overview' ? <>Good morning, {user.name.split(' ')[0]} <span className="wave">✦</span></> : 'Your tickets'}</h1>
                  <p className="welcome-subtitle">{activePage === 'Overview' ? 'Here’s what’s happening with your support requests.' : 'Track your requests and stay up to date with every response.'}</p>
                </div>
                <button className="button button-primary new-ticket-button" onClick={() => setIsCreateOpen(true)}><Plus size={17} /> New ticket</button>
              </section>

              {activePage === 'Overview' && (
                <>
                  <section className="metrics-grid" aria-label="Ticket summary">
                    <MetricCard icon={<FileText size={18} />} iconTone="violet" label="Total requests" value={totalTickets.toString()} change="Live from OpsDesk" trend="neutral" />
                    <MetricCard icon={<Clock3 size={18} />} iconTone="amber" label="Awaiting response" value={unresolvedTickets.toString()} change="Open or in progress" trend="neutral" />
                    <MetricCard icon={<Check size={19} />} iconTone="green" label="Resolved / closed" value={resolvedTickets.toString()} change="All completed requests" trend="neutral" />
                    <MetricCard icon={<Activity size={18} />} iconTone="blue" label="High-priority tickets" value={tickets.filter((ticket) => ticket.priority === 'high' || ticket.priority === 'critical').length.toString()} change="High or critical priority" trend="neutral" />
                  </section>

                  <section className="middle-grid">
                    <div className="panel trend-panel">
                      <div className="panel-heading">
                        <div><h2>Request activity</h2><p>Your support requests over time</p></div>
                        <button className="select-button" onClick={() => setNotice('Showing activity from the last 7 days.')}>Last 7 days <ChevronDown size={15} /></button>
                      </div>
                      <div className="chart-legend"><span><i className="legend-dot violet-dot" /> Created</span><span><i className="legend-dot mint-dot" /> Resolved</span></div>
                      <div className="chart" role="img" aria-label="Request activity trend chart">
                        <div className="chart-y-labels"><span>{chartMaximum}</span><span>{Math.round(chartMaximum * 2 / 3)}</span><span>{Math.round(chartMaximum / 3)}</span><span>0</span></div>
                        <div className="chart-plot">
                          <div className="chart-gridline line-one" /><div className="chart-gridline line-two" /><div className="chart-gridline line-three" /><div className="chart-gridline line-four" />
                          <svg viewBox="0 0 640 150" preserveAspectRatio="none" aria-hidden="true">
                            <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#8b75f8" stopOpacity=".19" /><stop offset="100%" stopColor="#8b75f8" stopOpacity="0" /></linearGradient></defs>
                            <path d={createdArea} fill="url(#chartFill)" />
                            <path d={createdLine} fill="none" stroke="#8973f5" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                            <path d={resolvedLine} fill="none" stroke="#78d8ba" strokeWidth="2.5" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
                            {weeklyActivity.length > 0 && <circle cx="640" cy={140 - (weeklyActivity[weeklyActivity.length - 1].created / chartMaximum) * 130} r="4.5" fill="#8973f5" stroke="white" strokeWidth="3" vectorEffect="non-scaling-stroke" />}
                          </svg>
                          <div className="chart-x-labels">{weeklyActivity.map((day) => <span key={day.key}>{day.label}</span>)}</div>
                        </div>
                      </div>
                    </div>

                    <div className="panel status-panel">
                      <div className="panel-heading"><div><h2>Request status</h2><p>Overview of your tickets</p></div><button className="more-button" aria-label="More status options" onClick={() => setNotice('Status summary updated.') }><MoreDots /></button></div>
                      <div className="status-content">
                        <div className="donut-wrap">
                          <div className="donut" style={donutStyle(totalTickets, statusCounts)}><div className="donut-center"><strong>{totalTickets}</strong><span>Total</span></div></div>
                        </div>
                        <div className="status-legend">
                          <StatusLegend color="purple" label="Open" value={statusCounts.open} />
                          <StatusLegend color="blue" label="In progress" value={statusCounts.in_progress} />
                          <StatusLegend color="green" label="Resolved" value={statusCounts.resolved} />
                          <StatusLegend color="gray" label="Closed" value={statusCounts.closed} />
                        </div>
                      </div>
                      <div className="status-footer"><ShieldCheck size={16} /><span>Everything is running smoothly</span><span className="status-live-dot" /></div>
                    </div>
                  </section>

                  <TicketList
                    tickets={filteredTickets.slice(0, 5)}
                    query={query}
                    statusFilter={statusFilter}
                    setStatusFilter={setStatusFilter}
                    onSelect={setSelectedTicket}
                    onViewAll={() => setActivePage('My tickets')}
                    showFilters={false}
                  />
                </>
              )}

              {activePage === 'My tickets' && (
                <TicketList
                  tickets={displayedTickets}
                  query={query}
                  statusFilter={statusFilter}
                  setStatusFilter={setStatusFilter}
                  onSelect={setSelectedTicket}
                  onViewAll={() => setActivePage('Overview')}
                  showFilters
                />
              )}
            </>
          )}
          <footer className="page-footer"><span>© {new Date().getFullYear()} OpsDesk</span><span><i className="footer-live-dot" /> All systems operational</span><button onClick={() => setActivePage('Knowledge base')}>Help & support</button></footer>
        </div>
      </main>

      {isCreateOpen && <CreateTicketModal onClose={() => setIsCreateOpen(false)} onCreate={createTicket} isSubmitting={isSubmittingTicket} />}
      {selectedTicket && <TicketDetail ticket={selectedTicket} onClose={() => setSelectedTicket(null)} />}
    </div>
  );
}

function NavItem({ icon, label, active = false, count, onClick }: { icon: ReactNode; label: string; active?: boolean; count?: string; onClick: () => void }) {
  return <button className={`nav-item ${active ? 'nav-item--active' : ''}`} onClick={onClick}>{icon}<span>{label}</span>{count && <small>{count}</small>}</button>;
}

function MetricCard({ icon, iconTone, label, value, change, trend }: { icon: ReactNode; iconTone: string; label: string; value: string; change: string; trend: 'up' | 'down' | 'neutral' }) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span className={`metric-icon ${iconTone}`}>{icon}</span><button className="metric-menu" aria-label={`${label} details`}><MoreDots /></button></div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className={`metric-change ${trend === 'neutral' ? 'change-neutral' : ''}`}>{trend === 'down' ? <ArrowDownRight size={14} /> : trend === 'up' ? <ArrowUpRight size={14} /> : <span className="tiny-dash" />}<span>{change}</span></div>
    </article>
  );
}

function StatusLegend({ color, label, value }: { color: string; label: string; value: number }) {
  return <div className="status-legend-row"><span className={`legend-square ${color}`} /><span>{label}</span><strong>{value}</strong></div>;
}

function TicketList({ tickets, query, statusFilter, setStatusFilter, onSelect, onViewAll, showFilters }: {
  tickets: Ticket[];
  query: string;
  statusFilter: StatusFilter;
  setStatusFilter: (filter: StatusFilter) => void;
  onSelect: (ticket: Ticket) => void;
  onViewAll: () => void;
  showFilters: boolean;
}) {
  const statuses: { label: string; value: StatusFilter }[] = [
    { label: 'All requests', value: 'all' },
    { label: 'Open', value: 'open' },
    { label: 'In progress', value: 'in_progress' },
    { label: 'Resolved', value: 'resolved' },
  ];

  return (
    <section className="panel tickets-panel">
      <div className="panel-heading tickets-heading">
        <div><div className="title-inline"><h2>{showFilters ? 'All requests' : 'Recent requests'}</h2><span className="count-pill">{tickets.length}</span></div><p>{showFilters ? 'Keep track of your submitted support requests.' : 'Stay in the loop with your latest support requests.'}</p></div>
        <button className="text-button" onClick={onViewAll}>{showFilters ? 'Back to overview' : 'View all requests'} <ArrowRight size={15} /></button>
      </div>
      {showFilters && <div className="ticket-controls"><div className="filter-tabs" role="group" aria-label="Filter tickets by status">{statuses.map((status) => <button key={status.value} className={statusFilter === status.value ? 'filter-tab filter-tab--active' : 'filter-tab'} onClick={() => setStatusFilter(status.value)}>{status.label}</button>)}</div><button className="filter-button" onClick={() => setStatusFilter('all')}><Filter size={15} /> Filters <ChevronDown size={14} /></button></div>}
      <div className="table-wrap">
        <table>
          <thead><tr><th>REQUEST</th><th>STATUS</th><th>PRIORITY</th><th>DEPARTMENT</th><th>CREATED</th><th><span className="sr-only">Open request</span></th></tr></thead>
          <tbody>
            {tickets.length ? tickets.map((ticket) => <tr key={ticket.id} onClick={() => onSelect(ticket)} tabIndex={0} onKeyDown={(event) => { if (event.key === 'Enter') onSelect(ticket); }}>
              <td><div className="request-cell"><div className={`request-icon request-${ticket.priority}`}><TicketIcon size={16} /></div><div className="request-copy"><strong>{ticket.title}</strong><span>{formatTicketId(ticket.id)} <i /> {ticket.createdBy}</span></div></div></td>
              <td><StatusBadge status={ticket.status} /></td>
              <td><PriorityBadge priority={ticket.priority} /></td>
              <td><span className="department-cell">{ticket.department}</span></td>
              <td><span className="date-cell">{formatDate(ticket.createdAt)}</span></td>
              <td><button className="row-arrow" aria-label={`View ${ticket.title}`}><ArrowRight size={16} /></button></td>
            </tr>) : <tr><td className="empty-row" colSpan={6}>{query ? `No requests match “${query}”.` : 'No requests to show.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <div className="table-bottom"><span>Showing <strong>{tickets.length}</strong> request{tickets.length === 1 ? '' : 's'}</span><button onClick={onViewAll}>See all requests <ArrowRight size={14} /></button></div>
    </section>
  );
}

function StatusBadge({ status }: { status: TicketStatus }) {
  const labels: Record<TicketStatus, string> = { open: 'Open', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed' };
  return <span className={`status-badge status-${status}`}><i />{labels[status]}</span>;
}

function PriorityBadge({ priority }: { priority: Priority }) {
  return <span className={`priority-badge priority-${priority}`}><i />{priority[0].toUpperCase() + priority.slice(1)}</span>;
}

function ActivityPage({ tickets, onSelect, onCreate }: {
  tickets: Ticket[];
  onSelect: (ticket: Ticket) => void;
  onCreate: () => void;
}) {
  const activity = getTicketActivity(tickets).slice(0, 20);
  const formatActivityTime = (date: string) => new Intl.DateTimeFormat('en', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(date));

  return (
    <section className="activity-page">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> WORKSPACE ACTIVITY</div>
          <h1>Activity</h1>
          <p className="welcome-subtitle">Recent ticket creation and update times for requests you can access.</p>
        </div>
        <button className="button button-primary new-ticket-button" onClick={onCreate}><Plus size={17} /> New ticket</button>
      </div>
      <section className="panel activity-panel">
        <div className="activity-panel-heading">
          <div><h2>Recent ticket activity</h2><p>Latest activity first · showing up to 20 requests</p></div>
          <span className="count-pill">{activity.length}</span>
        </div>
        {activity.length ? (
          <ol className="activity-list">
            {activity.map(({ ticket, kind, date }) => (
              <li className="activity-item" key={`${ticket.id}-${kind}`}>
                <span className="activity-marker"><TicketIcon size={16} /></span>
                <div className="activity-item-content">
                  <div className="activity-meta">
                    <strong>{kind === 'created' ? 'Ticket created' : 'Ticket updated'}</strong>
                    <time dateTime={date}>{formatActivityTime(date)}</time>
                  </div>
                  <button className="activity-ticket-link" onClick={() => onSelect(ticket)}>
                    <span><strong>{ticket.title}</strong><small>{formatTicketId(ticket.id)} · {ticket.department}</small></span>
                    <ArrowRight size={16} />
                  </button>
                  <div className="activity-badges"><StatusBadge status={ticket.status} /><PriorityBadge priority={ticket.priority} /></div>
                </div>
              </li>
            ))}
          </ol>
        ) : (
          <div className="activity-empty">
            <span className="activity-empty-icon"><Activity size={20} /></span>
            <strong>No ticket activity yet</strong>
            <p>New requests and their latest updates will appear here.</p>
            <button className="button button-primary" onClick={onCreate}><Plus size={15} /> Create a request</button>
          </div>
        )}
      </section>
    </section>
  );
}

function SettingsPage({ user, onSave }: {
  user: ApiUser;
  onSave: (input: { name: string; department: string }) => Promise<void>;
}) {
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

  return (
    <section className="settings-page">
      <div className="welcome-row">
        <div>
          <div className="eyebrow"><span className="eyebrow-dot" /> PERSONAL PREFERENCES</div>
          <h1>Settings</h1>
          <p className="welcome-subtitle">Manage the profile details used in your OpsDesk workspace.</p>
        </div>
      </div>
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
            <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)}>{departments.map((item) => <option key={item}>{item}</option>)}</select></label>
            {error && <p className="settings-feedback settings-feedback--error" role="alert">{error}</p>}
            {message && <p className="settings-feedback" role="status"><Check size={15} />{message}</p>}
            <div className="settings-form-actions"><span><ShieldCheck size={14} /> Changes are saved to your account.</span><button className="button button-primary" disabled={isSaving}><Save size={15} />{isSaving ? 'Saving…' : 'Save changes'}</button></div>
          </form>
        </section>
      </div>
    </section>
  );
}

function CreateTicketModal({ onClose, onCreate, isSubmitting }: { onClose: () => void; onCreate: (event: FormEvent<HTMLFormElement>) => void; isSubmitting: boolean }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-title">
        <div className="modal-heading"><div className="modal-icon"><Sparkles size={19} /></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button><h2 id="create-title">Create a support request</h2><p>Tell us what you need help with and we’ll take it from here.</p></div>
        <form className="ticket-form" onSubmit={onCreate}>
          <label>Request title<input name="title" placeholder="e.g. Can't access my email" required maxLength={100} /></label>
          <label>Description<textarea name="description" placeholder="Share a few details to help us resolve this faster..." required rows={4} maxLength={1000} /></label>
          <div className="form-row"><label>Department<select name="department" defaultValue="IT">{departments.map((department) => <option key={department}>{department}</option>)}</select></label><label>Priority<select name="priority" defaultValue="medium"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label></div>
          <div className="form-note"><ShieldCheck size={15} /> Your request will only be visible to you and the support team.</div>
          <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose} disabled={isSubmitting}>Cancel</button><button type="submit" className="button button-primary" disabled={isSubmitting}><Plus size={16} /> {isSubmitting ? 'Submitting…' : 'Submit request'}</button></div>
        </form>
      </section>
    </div>
  );
}

function TicketDetail({ ticket, onClose }: { ticket: Ticket; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="detail-drawer" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div className="detail-top"><span className="detail-id">{formatTicketId(ticket.id)}</span><button className="icon-button" aria-label="Close ticket details" onClick={onClose}><X size={19} /></button></div>
        <div className="detail-title-icon"><TicketIcon size={20} /></div>
        <h2 id="detail-title">{ticket.title}</h2>
        <p className="detail-description">{ticket.description}</p>
        <div className="detail-badges"><StatusBadge status={ticket.status} /><PriorityBadge priority={ticket.priority} /></div>
        <div className="detail-separator" />
        <div className="detail-section-title">Request details</div>
        <dl className="detail-list"><div><dt>Department</dt><dd>{ticket.department}</dd></div><div><dt>Created by</dt><dd>{ticket.createdBy}</dd></div><div><dt>Assigned to</dt><dd>{ticket.assignee ?? 'Awaiting assignment'}</dd></div><div><dt>Created</dt><dd>{formatDate(ticket.createdAt)}</dd></div></dl>
        <div className="detail-update"><div className="update-avatar">O</div><div><strong>OpsDesk Support</strong><p>We’ll notify you as soon as there’s an update on this request.</p><span><Clock3 size={12} /> Just now</span></div></div>
        <button className="button button-primary detail-close-button" onClick={onClose}>Done</button>
      </aside>
    </div>
  );
}

function KnowledgeBase({ onCreate }: { onCreate: () => void }) {
  const guides = [
    { icon: <ShieldCheck size={19} />, type: 'ACCOUNT & ACCESS', title: 'Getting started with your account', description: 'Password resets, multi-factor authentication, and access requests.' },
    { icon: <Laptop size={19} />, type: 'DEVICES & HARDWARE', title: 'Set up your work devices', description: 'Guides for laptops, printers, Wi-Fi, and other equipment.' },
    { icon: <CircleHelp size={19} />, type: 'COMMON QUESTIONS', title: 'Frequently asked questions', description: 'Quick answers to the most common support questions.' },
  ];
  return <section className="knowledge-page"><div className="eyebrow"><span className="eyebrow-dot" /> SELF-SERVICE SUPPORT</div><h1>Knowledge base</h1><p className="welcome-subtitle">Find quick answers and helpful guides from our support team.</p><label className="knowledge-search"><Search size={18} /><input placeholder="What can we help you find?" aria-label="Search knowledge base" /></label><div className="knowledge-grid">{guides.map((guide) => <button className="knowledge-card" key={guide.title}><span className="knowledge-icon">{guide.icon}</span><span className="knowledge-type">{guide.type}</span><strong>{guide.title}</strong><span className="knowledge-description">{guide.description}</span><span className="knowledge-link">Read guide <ArrowRight size={15} /></span></button>)}</div><div className="knowledge-contact"><div className="contact-icon"><Headphones size={20} /></div><div><strong>Couldn’t find what you’re looking for?</strong><p>Our support team can help you with anything else.</p></div><button className="button button-primary" onClick={onCreate}>Contact support <ArrowRight size={15} /></button></div></section>;
}

function MoreDots() {
  return <span className="more-dots" aria-hidden="true"><i /><i /><i /></span>;
}

function LoadingScreen() {
  return <main className="auth-loading"><div className="brand-mark"><Headphones size={20} /></div><span>Connecting to OpsDesk…</span></main>;
}

function LoginScreen({ initialError, onAuthenticated, onClearError }: {
  initialError: string;
  onAuthenticated: (session: AuthenticatedSession) => Promise<void>;
  onClearError: () => void;
}) {
  const [isRegistering, setIsRegistering] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [department, setDepartment] = useState('IT');
  const [formError, setFormError] = useState('');
  const displayedError = formError || initialError;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);
    setFormError('');
    onClearError();
    try {
      if (isRegistering) {
        await registerEmployee({ name, email, password, department });
        setIsRegistering(false);
      }
      await onAuthenticated(await login(email, password));
    } catch (error) {
      setFormError(errorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-shell">
      <section className="auth-story">
        <div className="auth-brand"><div className="brand-mark"><Headphones size={21} strokeWidth={2.5} /></div><span>ops<span>desk</span></span></div>
        <div className="auth-story-copy">
          <span className="auth-kicker"><i /> AC MOBILITY · INTERNAL SUPPORT</span>
          <h1>Work moves better when support just works.</h1>
          <p>One place to get help, track requests, and get back to what matters.</p>
          <div className="auth-benefits">
            <div><span><Check size={15} /></span><p><strong>One simple place to ask</strong><small>Get help from the right team without the runaround.</small></p></div>
            <div><span><Activity size={15} /></span><p><strong>Know where things stand</strong><small>Follow every request from open to resolved.</small></p></div>
            <div><span><ShieldCheck size={15} /></span><p><strong>Your requests stay yours</strong><small>Private, role-based access for your workspace.</small></p></div>
          </div>
        </div>
        <div className="auth-story-foot"><span>Thoughtful support. Clear answers.</span><span>OpsDesk · 2026</span></div>
        <div className="auth-orbit auth-orbit-one" /><div className="auth-orbit auth-orbit-two" />
      </section>
      <section className="auth-panel">
        <div className="auth-panel-inner">
          <div className="auth-mobile-brand"><div className="brand-mark"><Headphones size={19} /></div><span>ops<span>desk</span></span></div>
          <div className="auth-form-heading"><div className="auth-form-icon"><Sparkles size={19} /></div><h2>{isRegistering ? 'Create your account' : 'Welcome back'}</h2><p>{isRegistering ? 'Get started with your OpsDesk support workspace.' : 'Sign in to your support workspace to continue.'}</p></div>
          {displayedError && <div className="auth-error" role="alert">{displayedError}</div>}
          <form className="auth-form" onSubmit={submit}>
            {isRegistering && <>
              <label>Full name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required maxLength={120} placeholder="Your name" /></label>
              <label>Department<select value={department} onChange={(event) => setDepartment(event.target.value)}>{departments.map((item) => <option key={item}>{item}</option>)}</select></label>
            </>}
            <label>Email address<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required placeholder="you@company.com" /></label>
            <label>Password<input type="password" autoComplete={isRegistering ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={isRegistering ? 6 : undefined} placeholder={isRegistering ? 'At least 6 characters' : 'Enter your password'} /></label>
            <button type="submit" className="button button-primary auth-submit" disabled={isSubmitting}>{isSubmitting ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'} <ArrowRight size={16} /></button>
          </form>
          <div className="auth-switch">{isRegistering ? 'Already have an account?' : 'New to OpsDesk?'} <button onClick={() => { setIsRegistering(!isRegistering); setFormError(''); onClearError(); }}>{isRegistering ? 'Sign in' : 'Create an account'}</button></div>
          <p className="auth-privacy"><ShieldCheck size={14} /> Your account details are protected.</p>
        </div>
      </section>
    </main>
  );
}

export default App;
