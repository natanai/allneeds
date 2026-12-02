import type { CSSProperties } from 'react';
import eye from '../../../public/icons/feature-observation-eye.svg?inline';
import pulse from '../../../public/icons/feature-feelings.svg?inline';
import sprout from '../../../public/icons/feature-needs.svg?inline';
import styles from './ShortcutVisual.module.css';

export const shortcutDestinations = [
  { to: '/observations', label: 'Observations', tone: 'observations', icon: eye },
  { to: '/feelings', label: 'Feelings', tone: 'feelings', icon: pulse },
  { to: '/needs', label: 'Needs', tone: 'needs', icon: sprout },
] as const;
export type ShortcutDestination = typeof shortcutDestinations[number];

/** One visual composition for every silhouette, preset, and the Customizer sample.
 * The wrapping link/button owns all interaction and the accessible label. */
export function ShortcutFace({ destination }: { destination: ShortcutDestination }) {
  return (
    <span aria-hidden="true" data-shortcut-face="" className={`${styles.housing} ${styles[destination.tone]}`}>
      <span className={styles.inset} data-shortcut-art="">
        <span className={styles.icon} style={{ '--shortcut-icon': `url("${destination.icon}")` } as CSSProperties} />
      </span>
      <span className={styles.key} data-shortcut-key="">START</span>
    </span>
  );
}
export function ShortcutCaption({ destination }: { destination: ShortcutDestination }) {
  return <span className={styles.caption} data-shortcut-caption="">{destination.label}</span>;
}
export function ShortcutVisual({ destination }: { destination: ShortcutDestination }) {
  return <><ShortcutFace destination={destination} /><ShortcutCaption destination={destination} /></>;
}
