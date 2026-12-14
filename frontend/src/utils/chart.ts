import type { CSSProperties } from 'react';
import type { DashboardSummary } from '../models';

export function donutStyle(total: number, values: DashboardSummary['by_status']): CSSProperties {
  if (!total) return { background: '#e8e9ef' };
  const open = (values.open / total) * 100;
  const inProgress = open + (values.in_progress / total) * 100;
  const resolved = inProgress + (values.resolved / total) * 100;
  return {
    background: `conic-gradient(#7964e8 0 ${open}%, #54a0ee ${open}% ${inProgress}%, #4fc4a0 ${inProgress}% ${resolved}%, #e8e9ef ${resolved}% 100%)`,
  };
}

export function linePath(values: number[], maximum: number): string {
  const lastIndex = values.length - 1;
  return values.map((value, index) => {
    const x = (index / lastIndex) * 640;
    const y = 140 - (value / maximum) * 130;
    return `${index === 0 ? 'M' : 'L'} ${x} ${y}`;
  }).join(' ');
}
