import type { ReactNode } from 'react';
import { Surface } from '../../ui/primitives';
import styles from './EInkDisplay.module.css';

export function EInkDisplay({children,className}: {children: ReactNode; className?:string}) {
  return <Surface material="instrument" className={`${styles.frame} ${className ?? ''}`} data-material="e-ink"><Surface material="readout" className={styles.screen}>{children}</Surface></Surface>;
}
