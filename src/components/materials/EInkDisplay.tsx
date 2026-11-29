import type { ReactNode } from 'react';
import styles from './EInkDisplay.module.css';

export function EInkDisplay({children,className}: {children: ReactNode; className?:string}) {
  return <div className={`${styles.frame} ${className ?? ''}`} data-material="e-ink"><div className={styles.screen}>{children}</div></div>;
}
