import type { ComponentPropsWithRef, ReactNode } from 'react';
import { Action, ActionAnchor, TextRouteLink, LineIcon } from './primitives';
import styles from './NavigationChrome.module.css';

type Crumb = { to: string; label: string; icon?: ReactNode };
export function BreadcrumbTrail({ items, className }: { items: readonly Crumb[]; className?: string }) {
  return <nav className={[styles.breadcrumbs,className].filter(Boolean).join(' ')} aria-label="Breadcrumb" data-ui-owner="BreadcrumbTrail">
    <ol>{items.map((crumb,index) => {
      const current=index===items.length-1;
      return <li key={crumb.to} aria-current={current?'page':undefined}>{current
        ? <span className={styles.breadcrumbLabel}>{crumb.icon}{crumb.label}</span>
        : <TextRouteLink to={crumb.to}>{crumb.label}</TextRouteLink>}</li>;
    })}</ol>
  </nav>;
}
export function SkipLink({ target }: { target: string }) {
  return <ActionAnchor material="text" className="skip-link" href={target}>Skip to content</ActionAnchor>;
}
/** Alternate desktop launcher, suppressed when a dock or compact navigation owns the entry. */
export function FloatingCustomizerAction({ hidden, expanded, onClick }: { hidden: boolean; expanded: boolean; onClick: () => void }) {
  return <Action material="key" size="icon" className={[styles.customizerButton,hidden&&styles.launcherHidden].filter(Boolean).join(' ')} onClick={onClick} aria-expanded={expanded} aria-label="Open customizer"><LineIcon name="add" /></Action>;
}
export function TaskDock({ children }: { children: ReactNode }) {
  return <nav className={styles.taskbar} aria-label="Taskbar" data-ui-owner="TaskDock">{children}</nav>;
}
export function DockAction({ active=false, className, ...props }: ComponentPropsWithRef<'button'> & {active?:boolean}) {
  return <Action {...props} material="key" className={[styles.dockAction,active?styles.task:styles.start,className].filter(Boolean).join(' ')} />;
}

export function JournalMark({ history = false, className }: { history?: boolean; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3.5 6.5H12c2.2 0 4 1.8 4 4v16c0-2.2-1.8-4-4-4H3.5v-16Z" fill="var(--surface-raised)" />
      <path d="M28.5 6.5H20c-2.2 0-4 1.8-4 4v16c0-2.2 1.8-4 4-4h8.5v-16Z" fill="color-mix(in srgb, var(--action) 32%, var(--surface-raised) 68%)" />
      <path d="M16 10.5v16" stroke="var(--primary)" strokeWidth="2.6" />
      <path d="M22.5 6.5v7l2-1.4 2 1.4v-7Z" fill="var(--action)" />
      {history ? <circle cx="25" cy="7" r="5" fill="var(--surface-raised)" /> : null}
      {history ? <path d="M25 4.5V7l2 1.4" /> : null}
    </svg>
  );
}
