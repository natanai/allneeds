import { useId, type ComponentProps, type ReactNode, type Ref, type RefObject } from 'react';
import { assetPath } from '../../data/catalog';
import { Action, ActionSample, LineIcon, PageHeading, Readout, Surface } from '../../ui/primitives';
import { SheetGrip, useSheetDrag } from '../overlays/OverlayShell';
import { FeatureMark } from './ShortcutVisual';
import styles from './StorageCase.module.css';
import { satchelSheetEnterMs } from './satchelTiming';

type StorageCaseProps = {
  header: ReactNode;
  children: ReactNode;
  pocket?: ReactNode;
  sample?: boolean;
  animateEntrance?: boolean;
  dialogRef?: Ref<HTMLElement>;
};

/** The case, live material sample and individual folders share their stock. */
export function StorageCase({ header, children, pocket, sample = false, animateEntrance = false, dialogRef }: StorageCaseProps) {
  const contents = <>
    <div className={styles.flap}>{!sample && <CaseSnaps />}{header}</div>
    <div className={styles.lining} data-case-lining="">
      {children}
    </div>
    {pocket && <footer className={styles.frontPocket} data-case-front-pocket="">
      <PocketZip />
      <CaseSnaps />
      {pocket}
    </footer>}
  </>;
  return <Surface as="section" ref={dialogRef} material="storageCase" className={styles.case}
    data-case-sample={sample || undefined} data-open-satchel={dialogRef ? '' : undefined}
    data-satchel-entrance={dialogRef && animateEntrance ? '' : undefined}
    style={dialogRef && animateEntrance ? { animationDuration: `${satchelSheetEnterMs}ms` } : undefined}
    {...(dialogRef ? { id: 'strategy-satchel', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'satchel-title', tabIndex: -1 } : {})}>
    {dialogRef ? <main className={styles.room} aria-label="Inventory">{contents}</main> : contents}
  </Surface>;
}

export function StorageFlap({ dialogRef, onClose }: { dialogRef: RefObject<HTMLElement | null>; onClose: () => void }) {
  const flap = useSheetDrag(dialogRef, onClose, 'docked');
  return (
    <header className={styles.header} {...flap.header}>
      <Action material="text" className={styles.closeFlap} aria-label="Close strategy inventory"
        data-satchel-swipe-handle onClick={flap.onClick}>
        <SheetGrip className={styles.flapGrip} />
        <LineIcon name="down" className={styles.closeGlyph} />
        <span className={styles.desktopClose}>Close bag</span>
      </Action>
      <PageHeading id="satchel-title" tabIndex={-1} data-dialog-initial-focus className={styles.bagTitle}>Strategy inventory</PageHeading>
    </header>
  );
}

export function StorageFolderList(props: Omit<ComponentProps<'ul'>, 'className'>) {
  return <ul {...props} className={styles.folderList} data-folder-deck="" />;
}

export function StoragePaper({ id, present, hidden, children }: {
  id: string; present: boolean; hidden: boolean; children: ReactNode;
}) {
  return (
    <div className={styles.formShell} id={id} data-present-paper={present || undefined} hidden={hidden}>
      <div className={styles.formBody}>{children}</div>
    </div>
  );
}

/** Keep the hardware round at both the magnet and compartment scales. */
export function CaseSnaps({ y }: { y?: number }) {
  return <>{[5.2, 43.6].map(x => (
    <svg key={x} aria-hidden="true" focusable="false" className={styles.snap}
      x={x} y={y} width="3.2" height="3.2" viewBox="0 0 12 12">
      <circle cx="6" cy="6" r="5.5" fill="var(--snap)" stroke="var(--case-edge)" />
      <path d="M1.8 6a4.2 4.2 0 0 1 6-3.8" fill="none" stroke="white" opacity=".8" />
      <circle cx="6" cy="6" r="2.6" fill="var(--case-edge)" />
      <circle cx="6.5" cy="6.5" r="1.4" fill="var(--snap)" />
    </svg>
  ))}</>;
}

export const pocketFold = 'M0 .7 C.22 .73 .32 .83 .51 .82 S.87 .69 1 .66';

/** The leather overlaps just the foot of the paper. The coil keeps its gauge
 * as the pocket widens, with the slider resting against the left stop. */
function PocketZip() {
  const lip = useId().replace(/:/g, '');
  return <div aria-hidden="true" className={styles.zip}>
    <svg viewBox="0 0 1 1" preserveAspectRatio="none">
      <clipPath id={lip} clipPathUnits="objectBoundingBox">
        <path d={pocketFold + ' V1 H0Z'} />
      </clipPath>
      <path className={styles.opening} d={pocketFold + ' V.53 C.83 .55 .78 .59 .55 .58 S.19 .62 0 .6Z'} />
    </svg>
    <span className={styles.lip} style={{ clipPath: `url(#${lip})` }} />
    <svg className={styles.track} viewBox="0 0 1 1" preserveAspectRatio="none" fill="none">
      <path d={pocketFold} stroke="var(--zip-tape)" strokeWidth="4" vectorEffect="non-scaling-stroke" />
      <path d={pocketFold} className={styles.coil} />
    </svg>
    <span className={styles.pull} />
  </div>;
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
    <span className={styles.folderFace}><StorageFolderLabel need={need} count={count} /></span>
  </>;
  const layers = count > 1 || undefined;
  return sample
    ? <ActionSample material="pocket" className={styles.pocket} data-stacked={layers} aria-label={`${need.title}, ${count} saved strategies`}>{face}</ActionSample>
    : <Action {...props} aria-description={firstTitle} material="pocket" className={styles.pocket} data-stacked={layers}>{face}</Action>;
}

export function StorageFolderLabel({ need, count }: { need: { slug: string; title: string }; count?: number }) {
  return <span className={styles.folderLabel} data-folder-label="">
    <span className={styles.folderIdentity}>
      <FeatureMark variant="heading" iconUrl={assetPath(`icons/needs/${need.slug}.svg`)} />
      <span className={styles.folderTitle}>{need.title}</span>
    </span>
    {count !== undefined && <Readout variant="compact" className={styles.quantity}>{count}</Readout>}
  </span>;
}

/** The open tab uses the same identity and manila stock as its filed folder.
 * Its native button is the handle that returns the whole jacket to the bag. */
export function StorageFolderTab({ need, count, className, ...props }: Omit<PocketProps, 'sample' | 'firstTitle'>) {
  return <Action {...props} material="text" className={[styles.openFolderTab, className].filter(Boolean).join(' ')}
    data-folder-tab="" aria-description={`${count} saved ${count === 1 ? 'strategy' : 'strategies'}`}>
    <LineIcon name="back" />
    <StorageFolderLabel need={need} />
  </Action>;
}
