import { useId } from 'react';
import { Action } from '../../ui/primitives';
import type { ButtonHTMLAttributes } from 'react';
import styles from './SaveControl.module.css';

type SaveControlProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'> & {
  compact?: boolean;
  saved?: boolean;
};

/** The paper moves behind the bag front after the persisted saved state changes.
 * A form submission remains a labeled one-way action. Card controls are toggles. */
export function SaveControl({ compact = false, saved = false, className = '', ...props }: SaveControlProps) {
  const clip = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const submit = props.type === 'submit';
  const label = saved ? 'Remove from bag' : 'Add to bag';
  return <Action {...props} material="text" data-save-target="bag" data-paper-filed={saved}
    className={`${styles.control} ${submit ? styles.submit : ''} ${compact ? styles.compact : ''} ${className}`.trim()}
    aria-label={props['aria-label'] ?? label} title={props.title ?? label}
    aria-pressed={submit ? undefined : saved} disabled={props.disabled}>
    <svg className={styles.icon} viewBox="0 0 40 40" aria-hidden="true" focusable="false" strokeLinecap="round" strokeLinejoin="round">
      <defs><clipPath id={clip}><path d="M0 0H40V24H0Z" /></clipPath></defs>
      <path d="M7 24 Q6 17 13 18 L26 18 Q33 18 33 24Z" className={styles.lining} />
      <g clipPath={`url(#${clip})`}>
        <g className={styles.paper} data-filing-paper="">
          <path d="M12 3 L26 5 L24 22 L10 20Z" className={styles.sheet} />
          <path d="M15 8l7 1m-8 3 7 1m-8 3 5 .7" className={styles.writing} fill="none" />
        </g>
      </g>
      <g className={styles.leather}>
        <path d="M7 23 Q20 26 33 23 L32 35 Q20 39 8 35Z" className={styles.bag} />
        <path d="M10 26v7q10 3 20 0" className={styles.stitch} fill="none" />
      </g>
      <g className={styles.file}>
        <path d="M6 24q0-2 2-2h6l3 3h6l3-3h6q2 0 2 2l-2 10q0 2-3 2H11q-3 0-3-2Z" />
        <circle cx="20" cy="30" r="3.1" fill="var(--lining)" />
      </g>
      <g className={styles.tray}>
        <rect x="6" y="23" width="28" height="13" />
        <path d="M9 23v4h3v-4m16 0v4h3v-4" fill="var(--lining)" />
        <rect x="15" y="27" width="10" height="6" fill="var(--caption-color)" />
      </g>
      <path d="M31 9l3 3 3-3m-6 4 3 3 3-3" className={styles.arrow} fill="none" />
    </svg>
    {submit && !compact && <span>Add to bag</span>}
  </Action>;
}
