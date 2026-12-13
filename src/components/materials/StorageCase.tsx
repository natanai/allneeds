import { type ComponentProps, type ReactNode, type Ref } from 'react';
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
    <div className={styles.flap} data-case-flap="">{header}</div>
    <div className={styles.lining} data-case-lining="">
      {children}
    </div>
    {pocket && <footer className={styles.frontPocket} data-case-front-pocket="">{pocket}</footer>}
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
    {count !== undefined && <Readout variant="compact" className={styles.quantity} data-folder-grip="">{count}</Readout>}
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
