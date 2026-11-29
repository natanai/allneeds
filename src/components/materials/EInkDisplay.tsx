import type { ReactNode } from 'react';
import styles from './EInkDisplay.module.css';

export function EInkDisplay({children,className}: {children: ReactNode; className?:string}) {
  return <div className={`${styles.frame} ${className ?? ''}`} data-material="e-ink" data-material-role="instrument"><div className={styles.screen} data-material-role="readout">{children}</div></div>;
}
