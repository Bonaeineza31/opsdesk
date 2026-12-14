import type { ReactNode } from 'react';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { MoreDots } from './MoreDots';

interface MetricCardProps {
  icon: ReactNode;
  iconTone: string;
  label: string;
  value: string;
  change: string;
  trend: 'up' | 'down' | 'neutral';
}

export function MetricCard({ icon, iconTone, label, value, change, trend }: MetricCardProps) {
  return (
    <article className="metric-card">
      <div className="metric-top"><span className={`metric-icon ${iconTone}`}>{icon}</span><button className="metric-menu" aria-label={`${label} details`}><MoreDots /></button></div>
      <div className="metric-label">{label}</div>
      <div className="metric-value">{value}</div>
      <div className={`metric-change ${trend === 'neutral' ? 'change-neutral' : ''}`}>{trend === 'down' ? <ArrowDownRight size={14} /> : trend === 'up' ? <ArrowUpRight size={14} /> : <span className="tiny-dash" />}<span>{change}</span></div>
    </article>
  );
}

export function StatusLegend({ color, label, value }: { color: string; label: string; value: number }) {
  return <div className="status-legend-row"><span className={`legend-square ${color}`} /><span>{label}</span><strong>{value}</strong></div>;
}
