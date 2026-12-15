import { ArrowRight, ChevronDown, Headphones, LifeBuoy, X } from 'lucide-react';
import type { ApiUser } from '../../models';
import {
  SECTION_LABELS,
  pageLabel,
  pagesForRole,
  type NavSection,
  type PageId,
} from '../../routes/pages';
import { NavItem } from './NavItem';

interface SidebarProps {
  user: ApiUser;
  activePage: PageId;
  ticketCount: number;
  isOpen: boolean;
  onNavigate: (page: PageId) => void;
  onClose: () => void;
}

const SECTIONS: NavSection[] = ['workspace', 'tools', 'admin'];

export function Sidebar({ user, activePage, ticketCount, isOpen, onNavigate, onClose }: SidebarProps) {
  const pages = pagesForRole(user.role);

  return (
    <aside className={`sidebar ${isOpen ? 'sidebar--open' : ''}`}>
      <div className="brand">
        <div className="brand-mark"><Headphones size={20} strokeWidth={2.5} /></div>
        <span>ops<span>desk</span></span>
        <button className="icon-button sidebar-close" aria-label="Close menu" onClick={onClose}><X size={18} /></button>
      </div>

      <div className="workspace-switcher">
        <div className="workspace-avatar">A</div>
        <div className="workspace-copy"><strong>AC Mobility</strong><span>Support workspace</span></div>
        <ChevronDown size={16} className="muted-icon" />
      </div>

      {SECTIONS.map((section) => {
        const items = pages.filter((page) => page.section === section);
        if (!items.length) return null;
        const { title, ariaLabel } = SECTION_LABELS[section];
        return (
          <div key={section}>
            <div className={`nav-label ${section === 'workspace' ? '' : 'tools-label'}`}>{title}</div>
            <nav className="primary-nav" aria-label={ariaLabel}>
              {items.map((page) => {
                const Icon = page.icon;
                return (
                  <NavItem
                    key={page.id}
                    icon={<Icon size={18} />}
                    label={pageLabel(page.id, user.role)}
                    count={page.id === 'Tickets' || page.id === 'All tickets' ? ticketCount.toString() : undefined}
                    active={activePage === page.id}
                    onClick={() => onNavigate(page.id)}
                  />
                );
              })}
            </nav>
          </div>
        );
      })}

      <div className="sidebar-bottom">
        <div className="help-card">
          <div className="help-icon"><LifeBuoy size={17} /></div>
          <strong>Need a hand?</strong>
          <p>Our support team is always happy to help.</p>
          <button onClick={() => onNavigate('Knowledge base')}>Visit help center <ArrowRight size={14} /></button>
        </div>
      </div>
    </aside>
  );
}
