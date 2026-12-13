import { PageHeading, SectionHeading, Surface, ActionLink, MagnetBoard, catalogMagnetItem, type MagnetBoardItem } from '../../ui';
import { useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { ShuffleButton } from '../../components/forms/ShuffleButton';
import { fauxFeelingsBySlug } from '../../data/catalog';
import { readMagnetPlayPreference } from '../../persistence/magnetLayoutStore';
import styles from './FauxFeelingDetailPage.module.css';

type RelatedBoardProps = {
  title: string;
  items: MagnetBoardItem[];
  storageKey: string;
};

function RelatedBoard({ title, items, storageKey }: RelatedBoardProps) {
  const [playMode, setPlayMode] = useState(() => readMagnetPlayPreference(storageKey, true));
  const [shuffleVersion, setShuffleVersion] = useState(0);
  return (
    <section className={styles.related} aria-labelledby={`${storageKey}-title`}>
      <div className={styles.sectionHeader}>
        <SectionHeading id={`${storageKey}-title`}>{title}</SectionHeading>
        <ShuffleButton onClick={() => setShuffleVersion((current) => current + 1)} />
      </div>
      <div className={styles.boardWrapper}>
        <MagnetBoard items={items} playMode={playMode} onPlayModeChange={setPlayMode} storageKey={storageKey} shuffleVersion={shuffleVersion} ariaLabel={`${title} magnet board`} />
      </div>
    </section>
  );
}

export function FauxFeelingDetailPage() {
  const { slug = '' } = useParams();
  const fauxFeeling = fauxFeelingsBySlug.get(slug);
  const feelingItems = useMemo(() => (fauxFeeling?.feelings ?? []).map(word => catalogMagnetItem('feeling', word)), [fauxFeeling]);
  const needItems = useMemo(() => (fauxFeeling?.needs ?? []).map(word => catalogMagnetItem('need', word)), [fauxFeeling]);

  if (!fauxFeeling) {
    return <Surface as="section" className={styles.notFound} material="paper"><PageHeading>Faux feeling not found</PageHeading><ActionLink material="text" to="/faux-feelings">Return to faux feelings</ActionLink></Surface>;
  }

  return (
    <article className={styles.page}>
      <PageHeading stock="paper">Faux feeling: {fauxFeeling.title}</PageHeading>
      {feelingItems.length ? <RelatedBoard title="Feelings" items={feelingItems} storageKey={`/faux-feelings/${slug}:feelings`} /> : null}
      {needItems.length ? <RelatedBoard title="Needs" items={needItems} storageKey={`/faux-feelings/${slug}:needs`} /> : null}
    </article>
  );
}
