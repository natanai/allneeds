import { PageHeading, SectionHeading, Surface, ActionLink, ReferenceLink, PrintedNote } from '../../ui';
import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router';

import { MagnetBoard } from '../../components/magnets/MagnetBoard';
import type { MagnetBoardItem } from '../../components/magnets/MagnetBoard';
import { ShuffleButton } from '../../components/forms/ShuffleButton';
import { feelingsBySlug } from '../../data/catalog';
import reverseInferenceJson from '../../data/reverse-inference.json';
import { readMagnetPlayPreference } from '../../persistence/magnetLayoutStore';
import { FeelingInference } from './FeelingInference';
import { resolveFeelingInference, type ReverseInferenceIndex } from './feelingInferenceModel';
import styles from './FeelingDetailPage.module.css';

export function FeelingDetailPage() {
  const { slug = '' } = useParams();
  const feeling = feelingsBySlug.get(slug);
  const storageKey = `/feelings/${slug}/:0`;
  const [playMode, setPlayMode] = useState(() => readMagnetPlayPreference(storageKey));
  const [shuffleVersion, setShuffleVersion] = useState(0);

  useEffect(() => {
    setPlayMode(readMagnetPlayPreference(storageKey));
  }, [storageKey]);

  const needs = useMemo<MagnetBoardItem[]>(() => (feeling?.needs ?? []).map((need) => ({
    id: `needs-${need.slug}`,
    label: need.title,
    to: `/needs/${need.slug}`,
    kind: 'need',
    tone: 'selection',
    needSlug: need.slug,
  })), [feeling]);
  const inference = useMemo(
    () => resolveFeelingInference(reverseInferenceJson as ReverseInferenceIndex, slug),
    [slug],
  );

  if (!feeling) {
    return (
      <Surface as="section" material="paper" className={styles.notFound}>
        <PageHeading>Feeling not found</PageHeading>
        <PrintedNote>This feeling is not in the current production catalog.</PrintedNote>
        <ActionLink material="text" to="/feelings">Return to feelings</ActionLink>
      </Surface>
    );
  }

  return (
    <article className={styles.page}>
      <Surface as="header" className={styles.header} material="paperHeading">
        <PageHeading>Feeling: {feeling.title}</PageHeading>
        <PrintedNote size="body">{feeling.summary}</PrintedNote>
      </Surface>

      {needs.length ? (
        <section className={styles.magnetSection} aria-labelledby="related-needs-heading">
          <div className={styles.sectionHeader}>
            <SectionHeading id="related-needs-heading">Related needs</SectionHeading>
            <ShuffleButton onClick={() => setShuffleVersion((current) => current + 1)} />
          </div>
          <div className={styles.boardWrapper}>
            <MagnetBoard
              items={needs}
              playMode={playMode}
              onPlayModeChange={setPlayMode}
              storageKey={storageKey}
              shuffleVersion={shuffleVersion}
              ariaLabel={`Needs related to ${feeling.title}`}
            />
          </div>
        </section>
      ) : null}

      {feeling.poem ? (
        <Surface as="section" className={styles.poem} material="paper" aria-labelledby={`poem-${feeling.slug}`}>
          <SectionHeading id={`poem-${feeling.slug}`}>Poem reflection</SectionHeading>
          <figure>
            <PrintedNote as="blockquote" size="body">{feeling.poem.quotation}</PrintedNote>
            {feeling.poem.url ? (
              <figcaption>
                <ReferenceLink href={feeling.poem.url} target="_blank" rel="noopener noreferrer">Continue reading the poem</ReferenceLink>
              </figcaption>
            ) : null}
          </figure>
        </Surface>
      ) : null}

      {inference ? (
        <FeelingInference
          entry={inference.entry}
          feelingKey={inference.feelingKey}
          feelingTitle={feeling.title}
        />
      ) : null}
    </article>
  );
}
