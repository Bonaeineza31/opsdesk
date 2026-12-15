import { useMemo } from 'react';
import { Activity, Check, ChevronDown, Clock3, FileText, Plus, ShieldCheck } from 'lucide-react';
import { MetricCard, StatusLegend } from '../components/common/MetricCard';
import { MoreDots } from '../components/common/MoreDots';
import { PageHeader } from '../components/common/PageHeader';
import { TicketList } from '../components/tickets/TicketList';
import type { ApiUser, DashboardSummary, StatusFilter, Ticket } from '../models';
import { can } from '../policies/permissions';
import { donutStyle, getTicketCounts, getWeeklyTicketActivity, linePath } from '../utils';

interface OverviewPageProps {
  user: ApiUser;
  tickets: Ticket[];
  recentTickets: Ticket[];
  summary: DashboardSummary | null;
  query: string;
  statusFilter: StatusFilter;
  setStatusFilter: (filter: StatusFilter) => void;
  onSelect: (ticket: Ticket) => void;
  onViewAll: () => void;
  onCreate: () => void;
  onNotice: (message: string) => void;
}

export function OverviewPage({ user, tickets, recentTickets, summary, query, statusFilter, setStatusFilter, onSelect, onViewAll, onCreate, onNotice }: OverviewPageProps) {
  const todayLabel = new Intl.DateTimeFormat('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(new Date()).toUpperCase();
  const counts = useMemo(() => getTicketCounts(tickets), [tickets]);
  const weeklyActivity = useMemo(() => getWeeklyTicketActivity(tickets), [tickets]);
  const chartMaximum = Math.max(4, ...weeklyActivity.flatMap((day) => [day.created, day.resolved]));
  const createdLine = linePath(weeklyActivity.map((day) => day.created), chartMaximum);
  const resolvedLine = linePath(weeklyActivity.map((day) => day.resolved), chartMaximum);
  const createdArea = `${createdLine} L 640 150 L 0 150 Z`;

  const statusCounts = summary?.by_status ?? counts;
  const totalTickets = summary?.total_tickets ?? tickets.length;
  const unresolvedTickets = summary?.unresolved_tickets ?? counts.open + counts.in_progress;
  const resolvedTickets = summary?.resolved_tickets ?? counts.resolved + counts.closed;
  const highPriority = tickets.filter((ticket) => ticket.priority === 'high' || ticket.priority === 'critical').length;

  return (
    <>
      <PageHeader
        eyebrow={todayLabel}
        title={<>Good morning, {user.name.split(' ')[0]} <span className="wave">✦</span></>}
        subtitle="Here’s what’s happening with your support requests."
        action={<button className="button button-primary new-ticket-button" onClick={onCreate}><Plus size={17} /> New ticket</button>}
      />

      <section className="metrics-grid" aria-label="Ticket summary">
        <MetricCard icon={<FileText size={18} />} iconTone="violet" label="Total requests" value={totalTickets.toString()} change="Live from OpsDesk" trend="neutral" />
        <MetricCard icon={<Clock3 size={18} />} iconTone="amber" label="Awaiting response" value={unresolvedTickets.toString()} change="Open or in progress" trend="neutral" />
        <MetricCard icon={<Check size={19} />} iconTone="green" label="Resolved / closed" value={resolvedTickets.toString()} change="All completed requests" trend="neutral" />
        <MetricCard icon={<Activity size={18} />} iconTone="blue" label="High-priority tickets" value={highPriority.toString()} change="High or critical priority" trend="neutral" />
      </section>

      <section className="middle-grid">
        <div className="panel trend-panel">
          <div className="panel-heading">
            <div><h2>Request activity</h2><p>Your support requests over time</p></div>
            <button className="select-button" onClick={() => onNotice('Showing activity from the last 7 days.')}>Last 7 days <ChevronDown size={15} /></button>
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
          <div className="panel-heading"><div><h2>Request status</h2><p>Overview of your tickets</p></div><button className="more-button" aria-label="More status options" onClick={() => onNotice('Status summary updated.')}><MoreDots /></button></div>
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
        tickets={recentTickets}
        query={query}
        statusFilter={statusFilter}
        setStatusFilter={setStatusFilter}
        onSelect={onSelect}
        onViewAll={onViewAll}
        showFilters={false}
        scope={can(user.role, 'ticket:viewAll') ? 'all' : 'own'}
      />
    </>
  );
}
