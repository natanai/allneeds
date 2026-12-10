import { useLayoutEffect, useRef, type ComponentProps, type ReactNode, type Ref } from 'react';
import { SatchelMark } from './SatchelMark';
import { assetPath } from '../../data/catalog';
import { Action, ActionSample, Readout, Surface } from '../../ui/primitives';
import { FeatureMark } from './ShortcutVisual';
import styles from './StorageCase.module.css';

/** Inventory and the live editor sample use the same case, lining and pocket stock. */
type StorageCaseProps = {
  header: ReactNode;
  children: ReactNode;
  sample?: boolean;
  dialogRef?: Ref<HTMLElement>;
};

export function StorageCase({ header, children, sample = false, dialogRef }: StorageCaseProps) {
  const contents = <>
    <div className={styles.flap}>{header}</div>
    <div className={styles.lining}>
      {!sample && <div aria-hidden="true" className={styles.zipper}><i /></div>}
      {children}
    </div>
  </>;
  return <Surface as="section" ref={dialogRef} material="storageCase" className={styles.case}
    data-case-sample={sample || undefined} data-open-satchel={dialogRef ? '' : undefined}
    {...(dialogRef ? { id: 'strategy-satchel', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'satchel-title', tabIndex: -1 } : {})}>
    {dialogRef ? <main className={styles.room} aria-label="Inventory">{contents}</main> : contents}
  </Surface>;
}

export function SatchelPickup({ origin, count }: { origin?: DOMRect; count: number }) {
  const ghost = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = ghost.current;
    if (!node || !origin || !origin.width || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const duration = parseFloat(getComputedStyle(node).getPropertyValue('--case-opening')) || 0;
    if (!duration || typeof node.animate !== 'function') return;
    const end = node.getBoundingClientRect();
    const dx = origin.left + origin.width/2 - end.left - end.width/2;
    const dy = origin.top + origin.height/2 - end.top - end.height/2;
    const start = Math.min(1, origin.width/end.width, origin.height/end.height);
    const animations = [
      node.animate([
        { transform: `translate(${dx}px,${dy}px) scale(${start})`, opacity: 1 },
        { transform: 'scale(.91)', opacity: 1, offset: .58 },
        { transform: 'scale(1.06)', opacity: 0 },
      ], { duration, easing: 'cubic-bezier(.2,.62,.28,1)' }),
      node.querySelector('[data-satchel-flap]')!.animate([
        { transform: 'none', offset: .38 }, { transform: 'perspective(90px) rotateX(115deg)' },
      ], { duration, easing: 'ease-in' }),
    ];
    const room = node.previousElementSibling;
    if (room?.hasAttribute('data-open-satchel')) animations.push(room.animate([
      { opacity: 0 }, { opacity: .12, offset: .35 }, { opacity: 1, offset: .84 },
    ], { duration }));
    return () => animations.forEach(animation => animation.cancel());
  }, [origin]);
  return <div className={styles.pickup} ref={ghost} aria-hidden="true"><SatchelMark count={count} /></div>;
}

type PocketProps = Omit<ComponentProps<typeof Action>, 'children' | 'material'> & {
  need: { slug: string; title: string };
  count: number;
  firstTitle?: string;
  sample?: boolean;
};

export function StoragePocket({ need, count, firstTitle, sample = false, ...props }: PocketProps) {
  const face = <>
    <span className={styles.slip}>
      <span>{need.title}</span>
      {firstTitle && <span className={styles.cardPeek} aria-hidden="true">{firstTitle}</span>}
    </span>
    <span className={styles.front} aria-hidden="true">
      <FeatureMark variant="heading" iconUrl={assetPath(`icons/needs/${need.slug}.svg`)} />
      <Readout variant="compact" className={styles.quantity}>{count}</Readout>
    </span>
  </>;
  return sample
    ? <ActionSample material="pocket" className={styles.pocket} data-stacked={count > 1 || undefined} aria-label={`${need.title}, ${count} saved strategies`}>{face}</ActionSample>
    : <Action {...props} aria-description={firstTitle} material="pocket" className={styles.pocket} data-stacked={count > 1 || undefined}>{face}</Action>;
}
