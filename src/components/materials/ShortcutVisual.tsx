import type { CSSProperties, ReactNode } from 'react';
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
type DeviceTone = ShortcutDestination['tone'];

/** The same masked feature artwork in navigation and on a molded face.
 * Context selects ink and size; the asset and mask renderer are shared. */
export function FeatureMark({iconUrl,variant}:{iconUrl:string;variant:'device'|'navigation'}){
  return <span aria-hidden="true" data-ui-owner="FeatureMark" data-ui-role="featureGlyph" data-feature-mark={variant}
    data-shortcut-ink={variant==='device'?'mask':undefined} className={styles.featureMark}
    style={{'--feature-mark-url':`url("${iconUrl}")`} as CSSProperties}/>;
}

/** One visual composition for every silhouette, preset, and the Customizer sample.
 * The wrapping link/button owns all interaction and the accessible label. */
export function DeviceFace({ tone, iconUrl, symbol }: { tone: DeviceTone; iconUrl?: string; symbol?: ReactNode }) {
  return (
    <span aria-hidden="true" data-shortcut-face="" data-ui-owner="DeviceFace" data-ui-role="deviceFace" data-device-tone={tone} data-molded-housing="shortcut" className={`${styles.housing} ${styles[tone]}`}>
      <span className={styles.inset} data-shortcut-art="">
        {iconUrl ? <FeatureMark iconUrl={iconUrl} variant="device" /> : <span className={styles.symbol} data-shortcut-ink="symbol">{symbol}</span>}
      </span>
      <span className={styles.key} data-shortcut-key="">START</span>
    </span>
  );
}
export function ShortcutFace({ destination }: { destination: ShortcutDestination }) {
  return <DeviceFace tone={destination.tone} iconUrl={destination.icon} />;
}
export function DeviceCaption({ children }: { children: ReactNode }) {
  return <span className={styles.caption} data-shortcut-caption="" data-ui-owner="DeviceCaption" data-ui-role="deviceCaption">{children}</span>;
}
export function ShortcutCaption({ destination }: { destination: ShortcutDestination }) {
  return <DeviceCaption>{destination.label}</DeviceCaption>;
}
export function ShortcutVisual({ destination }: { destination: ShortcutDestination }) {
  return <><ShortcutFace destination={destination} /><ShortcutCaption destination={destination} /></>;
}
