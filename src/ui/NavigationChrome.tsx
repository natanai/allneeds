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
