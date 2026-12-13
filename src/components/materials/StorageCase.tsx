import { useId, type ComponentProps, type ReactNode, type Ref } from 'react';
import { assetPath } from '../../data/catalog';
import { Action, ActionSample, LineIcon, Readout, Surface } from '../../ui/primitives';
import { FeatureMark } from './ShortcutVisual';
import styles from './StorageCase.module.css';

type StorageCaseProps = {
  header: ReactNode;
  children: ReactNode;
  pocket?: ReactNode;
  sample?: boolean;
  dialogRef?: Ref<HTMLElement>;
};

/** The case, live material sample and individual folders share their stock. */
export function StorageCase({ header, children, pocket, sample = false, dialogRef }: StorageCaseProps) {
  const contents = <>
    <div className={styles.flap}>{header}</div>
    <div className={styles.lining} data-case-lining="">
      {children}
    </div>
    {pocket && <footer className={styles.frontPocket} data-case-front-pocket="">
      <PocketZip />
      {pocket}
    </footer>}
  </>;
  return <Surface as="section" ref={dialogRef} material="storageCase" className={styles.case}
    data-case-sample={sample || undefined} data-open-satchel={dialogRef ? '' : undefined}
    {...(dialogRef ? { id: 'strategy-satchel', role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'satchel-title', tabIndex: -1 } : {})}>
    {dialogRef ? <main className={styles.room} aria-label="Inventory">{contents}</main> : contents}
  </Surface>;
}

/** The paper sits between the two edges. Keep the pull at its actual size on wide screens. */
function PocketZip() {
  const lip = useId().replace(/:/g, '');
  const front = 'M0 .38 C.09 .95 .89 1.07 1 .16';
  const back = 'M0 .38 C.28 .57 .67 .28 1 .16';
  return <div aria-hidden="true" className={styles.zip}>
    <svg viewBox="0 0 1 1" preserveAspectRatio="none">
      <clipPath id={lip} clipPathUnits="objectBoundingBox">
        <path d={front + ' V1 H0Z'} />
      </clipPath>
      <path d={back + front} fillRule="evenodd" fill="var(--zip-tape)" />
      <path d={back} className={styles.teeth} />
    </svg>
    <span className={styles.lip} style={{ clipPath: `url(#${lip})` }} />
    <svg className={styles.track} viewBox="0 0 1 1" preserveAspectRatio="none">
      <path d={front} vectorEffect="non-scaling-stroke" fill="none" stroke="var(--zip-tape)" strokeWidth="6" />
      <path d={front} className={styles.teeth} />
    </svg>
    <svg className={styles.pull} viewBox="0 0 32 28" fill="var(--zip-metal)" stroke="var(--zip-tape)">
      <rect x="16" y="1" width="15" height="9" rx="3" />
      <path fillRule="evenodd" d="M22 5q3 0 2 3L10 26q-2 2-4 0l-4-4q-2-2 0-4L20 6Zm-9 9-8 6 3 3 6-8Z" />
      <path d="m20 9 6-5" strokeWidth="2" strokeLinecap="round" />
    </svg>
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
