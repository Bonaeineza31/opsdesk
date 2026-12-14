import type { ReactNode } from 'react';

interface NavItemProps {
  icon: ReactNode;
  label: string;
  active?: boolean;
  count?: string;
  onClick: () => void;
}

export function NavItem({ icon, label, active = false, count, onClick }: NavItemProps) {
  return <button className={`nav-item ${active ? 'nav-item--active' : ''}`} onClick={onClick}>{icon}<span>{label}</span>{count && <small>{count}</small>}</button>;
}
