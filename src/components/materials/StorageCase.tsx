import { useLayoutEffect, useRef, type ComponentProps, type ReactNode, type Ref } from 'react';
import { assetPath } from '../../data/catalog';
import { Action, ActionSample, Readout, Surface } from '../../ui/primitives';
import { FeatureMark } from './ShortcutVisual';
import styles from './StorageCase.module.css';

type FoldProps = {
  animateOpening: boolean;
  closing: boolean;
  onFolded: () => void;
  count: number;
};

/** A cover anchored to the seam. Reversing history reverses this same hinge. */
function CaseFlap({ animateOpening, closing, onFolded, count }: FoldProps) {
  const cover = useRef<HTMLDivElement>(null);
  const hinge = useRef<Animation | null>(null);
  const animateFirstOpen = useRef(animateOpening);

  useLayoutEffect(() => {
    const node = cover.current;
    if (!node || (!closing && !animateFirstOpen.current && !hinge.current)) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const duration = Number(getComputedStyle(node).getPropertyValue('--case-opening'));
    let settled = false;
    let deadline: number | undefined;
    const settle = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(deadline);
      node.hidden = true;
      hinge.current?.cancel();
      hinge.current = null;
      if (closing) onFolded();
    };
    if (motion.matches || !(duration > 0) || typeof node.animate !== 'function') {
      settle();
      return;
    }
    node.hidden = false;
    let animation = hinge.current;
    if (!animation) {
      animation = node.animate([
        { transform: 'rotateX(0deg)' },
        { transform: 'rotateX(-78deg)', offset: .7 },
        { transform: 'rotateX(-111deg)' },
      ], { duration, easing: 'cubic-bezier(.36,0,.22,1)', fill: 'both' });
      animation.pause();
      animation.currentTime = closing ? duration : 0;
      hinge.current = animation;
    }
    if (closing && animation.currentTime === 0) {
      settle();
      return;
    }
    animation.playbackRate = closing ? -1 : 1;
    animation.onfinish = settle;
    animation.play();
    // WebKit can skip the finish event when the cover swings outside the clipped room.
    // Routing and access to the folders must still settle at the end of that turn.
    const elapsed = Number(animation.currentTime) || 0;
    const remaining = closing ? elapsed : duration - elapsed;
    deadline = window.setTimeout(settle, Math.max(0, remaining) + 64);
    const motionChanged = () => { if (motion.matches) settle(); };
    motion.addEventListener('change', motionChanged);
    return () => {
      settled = true;
      window.clearTimeout(deadline);
      animation.onfinish = null;
      motion.removeEventListener('change', motionChanged);
    };
  }, [closing, onFolded]);
  useLayoutEffect(() => () => { hinge.current?.cancel(); hinge.current = null; }, []);

  return <div className={styles.foldStage} aria-hidden="true">
    <div className={styles.cover} ref={cover} hidden data-case-fold={closing ? 'closing' : 'opening'}>
      <div className={styles.coverFace}><span className={styles.coverPin}>{count}</span></div>
      <div className={styles.coverLining} />
    </div>
  </div>;
}

type StorageCaseProps = {
  header: ReactNode;
  children: ReactNode;
  sample?: boolean;
  dialogRef?: Ref<HTMLElement>;
  fold?: FoldProps;
};

/** The case, live material sample and individual folders share their stock. */
export function StorageCase({ header, children, sample = false, dialogRef, fold }: StorageCaseProps) {
  const contents = <>
    <div className={styles.flap}>{header}</div>
    <div className={styles.lining} data-case-lining="">
      {!sample && <div aria-hidden="true" className={styles.zipper}><i /></div>}
      {children}
    </div>
    {fold && <CaseFlap {...fold} />}
  </>;
  return <Surface as="section" ref={dialogRef} material="storageCase" className={styles.case}
    data-case-sample={sample || undefined} data-open-satchel={dialogRef ? '' : undefined}
    {...(dialogRef ? { id: 'strategy-satchel', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'satchel-title', tabIndex: -1 } : {})}>
    {dialogRef ? <main className={styles.room} aria-label="Inventory">{contents}</main> : contents}
  </Surface>;
}

type PocketProps = Omit<ComponentProps<typeof Action>, 'children' | 'material'> & {
  need: { slug: string; title: string };
  count: number;
  firstTitle?: string;
  sample?: boolean;
};

export function StoragePocket({ need, count, firstTitle, sample = false, ...props }: PocketProps) {
  const face = <>
    <span className={styles.fileBack} aria-hidden="true" />
    {count > 0 && <span className={styles.cardEdges} aria-hidden="true" />}
    <span className={styles.folderFace}>
      <span className={styles.folderTitle}>{need.title}</span>
      <span className={styles.folderMarks} aria-hidden="true">
        <FeatureMark variant="heading" iconUrl={assetPath(`icons/needs/${need.slug}.svg`)} />
        <Readout variant="compact" className={styles.quantity}>{count}</Readout>
      </span>
    </span>
  </>;
  const layers = count > 1 || undefined;
  return sample
    ? <ActionSample material="pocket" className={styles.pocket} data-stacked={layers} aria-label={`${need.title}, ${count} saved strategies`}>{face}</ActionSample>
    : <Action {...props} aria-description={firstTitle} material="pocket" className={styles.pocket} data-stacked={layers}>{face}</Action>;
}
