import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';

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
      <section className={styles.notFound}>
        <h1>Feeling not found</h1>
        <p>This feeling is not in the current production catalog.</p>
        <Link to="/feelings">Return to feelings</Link>
      </section>
    );
  }

  return (
    <article className={styles.page}>
      <header className={styles.header} data-material-role="paper">
        <h1>Feeling: {feeling.title}</h1>
        <p>{feeling.summary}</p>
      </header>

      {needs.length ? (
        <section className={styles.magnetSection} aria-labelledby="related-needs-heading">
          <div className={styles.sectionHeader}>
            <h2 id="related-needs-heading" className={styles.sectionTitle}>Related needs</h2>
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
        <section className={styles.poem} data-material-role="paper" aria-labelledby={`poem-${feeling.slug}`}>
          <h2 id={`poem-${feeling.slug}`} className={styles.sectionTitle}>Poem reflection</h2>
          <figure>
            <blockquote>{feeling.poem.quotation}</blockquote>
            {feeling.poem.url ? (
              <figcaption>
                <a href={feeling.poem.url} target="_blank" rel="noopener noreferrer">Continue reading the poem</a>
              </figcaption>
            ) : null}
          </figure>
        </section>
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
