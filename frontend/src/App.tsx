import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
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
  LifeBuoy,
  Laptop,
  Menu,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Ticket as TicketIcon,
  X,
} from 'lucide-react';
import {
  filterTickets,
  formatDate,
  getTicketCounts,
  initialTickets,
  type Priority,
  type StatusFilter,
  type Ticket,
  type TicketStatus,
} from './data';

type Page = 'Overview' | 'My tickets' | 'Knowledge base';

const departments = ['IT', 'Operations', 'Fleet', 'Finance', 'HR', 'Customer Support'];

function App() {
  const [tickets, setTickets] = useState(initialTickets);
  const [activePage, setActivePage] = useState<Page>('Overview');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notice, setNotice] = useState('');
  const todayLabel = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }).format(new Date()).toUpperCase();
  const chartDateLabels = Array.from({ length: 7 }, (_, index) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - index));
    return new Intl.DateTimeFormat('en', { month: 'short', day: '2-digit' }).format(date);
  });

  const counts = useMemo(() => getTicketCounts(tickets), [tickets]);
  const filteredTickets = useMemo(
    () => filterTickets(tickets, query, statusFilter),
    [tickets, query, statusFilter],
  );

  function createTicket(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const newTicket: Ticket = {
      id: `OPS-${2482 + tickets.length - initialTickets.length}`,
      title: String(formData.get('title')).trim(),
      description: String(formData.get('description')).trim(),
      department: String(formData.get('department')),
      priority: String(formData.get('priority')) as Priority,
      status: 'open',
      createdBy: 'You',
      assignee: null,
      createdAt: new Date().toISOString(),
    };
    setTickets((current) => [newTicket, ...current]);
    setStatusFilter('all');
    setQuery('');
    setIsCreateOpen(false);
    setActivePage('My tickets');
    setNotice('Your ticket has been created.');
    window.setTimeout(() => setNotice(''), 3500);
  }

  const displayedTickets = activePage === 'My tickets'
    ? filteredTickets.filter((ticket) => ticket.createdBy === 'You' || ticket.createdBy === 'Jordan Lee')
    : filteredTickets;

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
          <NavItem icon={<TicketIcon size={18} />} label="My tickets" count={tickets.filter((ticket) => ticket.createdBy === 'You' || ticket.createdBy === 'Jordan Lee').length.toString()} active={activePage === 'My tickets'} onClick={() => { setActivePage('My tickets'); setSidebarOpen(false); }} />
          <NavItem icon={<BookOpen size={18} />} label="Knowledge base" active={activePage === 'Knowledge base'} onClick={() => { setActivePage('Knowledge base'); setSidebarOpen(false); }} />
        </nav>

        <div className="nav-label tools-label">YOUR TOOLS</div>
        <nav className="primary-nav" aria-label="Tools">
          <NavItem icon={<Activity size={18} />} label="Activity" onClick={() => setNotice('You’re all caught up on activity.')} />
          <NavItem icon={<Settings size={18} />} label="Settings" onClick={() => setNotice('Settings will be available when your account is connected.')} />
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><LifeBuoy size={17} /></div>
            <strong>Need a hand?</strong>
            <p>Our support team is always happy to help.</p>
            <button onClick={() => setActivePage('Knowledge base')}>Visit help center <ArrowRight size={14} /></button>
          </div>
          <button className="profile-button">
            <div className="avatar avatar--profile">JL</div>
            <div className="profile-copy"><strong>Jordan Lee</strong><span>Employee</span></div>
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
            <button className="icon-button notification-button" aria-label="Notifications" onClick={() => setNotice('You’re all caught up.')}><Bell size={19} /><i /></button>
            <span className="topbar-divider" />
            <div className="avatar avatar--top">JL</div>
          </div>
        </header>

        <div className="page-content">
          {notice && <div className="toast" role="status"><Check size={17} />{notice}<button className="toast-close" aria-label="Dismiss notification" onClick={() => setNotice('')}><X size={16} /></button></div>}
          {activePage === 'Knowledge base' ? (
            <KnowledgeBase onCreate={() => setIsCreateOpen(true)} />
          ) : (
            <>
              <section className="welcome-row">
                <div>
                  <div className="eyebrow"><span className="eyebrow-dot" /> {todayLabel}</div>
                  <h1>{activePage === 'Overview' ? <>Good morning, Jordan <span className="wave">✦</span></> : 'Your tickets'}</h1>
                  <p className="welcome-subtitle">{activePage === 'Overview' ? 'Here’s what’s happening with your support requests.' : 'Track your requests and stay up to date with every response.'}</p>
                </div>
                <button className="button button-primary new-ticket-button" onClick={() => setIsCreateOpen(true)}><Plus size={17} /> New ticket</button>
              </section>

              {activePage === 'Overview' && (
                <>
                  <section className="metrics-grid" aria-label="Ticket summary">
                    <MetricCard icon={<FileText size={18} />} iconTone="violet" label="Total requests" value={tickets.length.toString()} change="+2 this week" trend="up" />
                    <MetricCard icon={<Clock3 size={18} />} iconTone="amber" label="Awaiting response" value={(counts.open + counts.in_progress).toString()} change="Across all requests" trend="neutral" />
                    <MetricCard icon={<Check size={19} />} iconTone="green" label="Resolved this month" value={counts.resolved.toString()} change="+12% from last month" trend="up" />
                    <MetricCard icon={<Activity size={18} />} iconTone="blue" label="Avg. response time" value="2.4h" change="18% faster this month" trend="down" />
                  </section>

                  <section className="middle-grid">
                    <div className="panel trend-panel">
                      <div className="panel-heading">
                        <div><h2>Request activity</h2><p>Your support requests over time</p></div>
                        <button className="select-button" onClick={() => setNotice('Showing activity from the last 7 days.')}>Last 7 days <ChevronDown size={15} /></button>
                      </div>
                      <div className="chart-legend"><span><i className="legend-dot violet-dot" /> Created</span><span><i className="legend-dot mint-dot" /> Resolved</span></div>
                      <div className="chart" role="img" aria-label="Request activity trend chart">
                        <div className="chart-y-labels"><span>12</span><span>8</span><span>4</span><span>0</span></div>
                        <div className="chart-plot">
                          <div className="chart-gridline line-one" /><div className="chart-gridline line-two" /><div className="chart-gridline line-three" /><div className="chart-gridline line-four" />
                          <svg viewBox="0 0 640 150" preserveAspectRatio="none" aria-hidden="true">
                            <defs><linearGradient id="chartFill" x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor="#8b75f8" stopOpacity=".19" /><stop offset="100%" stopColor="#8b75f8" stopOpacity="0" /></linearGradient></defs>
                            <path d="M0 112 C42 105 53 91 91 96 S151 67 183 76 S244 87 275 62 S336 80 366 67 S423 39 458 53 S516 44 548 24 S604 41 640 12 L640 150 L0 150 Z" fill="url(#chartFill)" />
                            <path d="M0 112 C42 105 53 91 91 96 S151 67 183 76 S244 87 275 62 S336 80 366 67 S423 39 458 53 S516 44 548 24 S604 41 640 12" fill="none" stroke="#8973f5" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                            <path d="M0 131 C52 124 55 126 91 119 S148 125 183 108 S243 115 275 104 S335 116 366 99 S424 108 458 94 S516 104 548 85 S605 96 640 72" fill="none" stroke="#78d8ba" strokeWidth="2.5" strokeDasharray="5 6" vectorEffect="non-scaling-stroke" />
                            <circle cx="548" cy="24" r="4.5" fill="#8973f5" stroke="white" strokeWidth="3" vectorEffect="non-scaling-stroke" />
                          </svg>
                          <div className="chart-x-labels">{chartDateLabels.map((date) => <span key={date}>{date}</span>)}</div>
                        </div>
                      </div>
                    </div>

                    <div className="panel status-panel">
                      <div className="panel-heading"><div><h2>Request status</h2><p>Overview of your tickets</p></div><button className="more-button" aria-label="More status options" onClick={() => setNotice('Status summary updated.') }><MoreDots /></button></div>
                      <div className="status-content">
                        <div className="donut-wrap">
                          <div className="donut"><div className="donut-center"><strong>{tickets.length}</strong><span>Total</span></div></div>
                        </div>
                        <div className="status-legend">
                          <StatusLegend color="purple" label="Open" value={counts.open} />
                          <StatusLegend color="blue" label="In progress" value={counts.in_progress} />
                          <StatusLegend color="green" label="Resolved" value={counts.resolved} />
                          <StatusLegend color="gray" label="Closed" value={counts.closed} />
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

      {isCreateOpen && <CreateTicketModal onClose={() => setIsCreateOpen(false)} onCreate={createTicket} />}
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
              <td><div className="request-cell"><div className={`request-icon request-${ticket.priority}`}><TicketIcon size={16} /></div><div className="request-copy"><strong>{ticket.title}</strong><span>{ticket.id} <i /> {ticket.createdBy}</span></div></div></td>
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

function CreateTicketModal({ onClose, onCreate }: { onClose: () => void; onCreate: (event: FormEvent<HTMLFormElement>) => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-title">
        <div className="modal-heading"><div className="modal-icon"><Sparkles size={19} /></div><button className="icon-button" aria-label="Close dialog" onClick={onClose}><X size={19} /></button><h2 id="create-title">Create a support request</h2><p>Tell us what you need help with and we’ll take it from here.</p></div>
        <form className="ticket-form" onSubmit={onCreate}>
          <label>Request title<input name="title" placeholder="e.g. Can't access my email" required maxLength={100} /></label>
          <label>Description<textarea name="description" placeholder="Share a few details to help us resolve this faster..." required rows={4} maxLength={1000} /></label>
          <div className="form-row"><label>Department<select name="department" defaultValue="IT">{departments.map((department) => <option key={department}>{department}</option>)}</select></label><label>Priority<select name="priority" defaultValue="medium"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></label></div>
          <div className="form-note"><ShieldCheck size={15} /> Your request will only be visible to you and the support team.</div>
          <div className="modal-actions"><button type="button" className="button button-quiet" onClick={onClose}>Cancel</button><button type="submit" className="button button-primary"><Plus size={16} /> Submit request</button></div>
        </form>
      </section>
    </div>
  );
}

function TicketDetail({ ticket, onClose }: { ticket: Ticket; onClose: () => void }) {
  return (
    <div className="modal-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <aside className="detail-drawer" role="dialog" aria-modal="true" aria-labelledby="detail-title">
        <div className="detail-top"><span className="detail-id">{ticket.id}</span><button className="icon-button" aria-label="Close ticket details" onClick={onClose}><X size={19} /></button></div>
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

export default App;
