import { useMemo, useState } from 'react';

import { PageHeading, SectionHeading, CatalogToolbar, MagnetBoard, EmptyState, ActionLink, WheelMark, Surface } from '../../ui';
import type { MagnetBoardItem } from '../../components/magnets/MagnetBoard';
import { assetPath, feelings } from '../../data/catalog';
import { readBrowseQuery, writeBrowseQuery } from '../../persistence/browseState';
import { readMagnetPlayPreference } from '../../persistence/magnetLayoutStore';
import styles from './FeelingsPage.module.css';

export function FeelingsPage() {
  const [query, setQueryState] = useState(() => readBrowseQuery('feelings'));
  const [playMode, setPlayMode] = useState(() => readMagnetPlayPreference('/feelings/:0'));
  const [shuffleVersion, setShuffleVersion] = useState(0);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const setQuery = (value: string) => setQueryState(writeBrowseQuery('feelings', value));

  const visibleFeelings = useMemo(
    () => normalizedQuery
      ? feelings.filter((feeling) => feeling.title.toLocaleLowerCase().includes(normalizedQuery))
      : feelings,
    [normalizedQuery],
  );

  const items = useMemo<MagnetBoardItem[]>(() => visibleFeelings.map((feeling) => ({
    id: `feelings-${feeling.slug}`,
    label: feeling.title,
    to: `/feelings/${feeling.slug}`,
    kind: 'feeling',
    tone: 'selection',
    iconUrl: assetPath(`icons/feelings/${feeling.slug}.svg`),
  })), [visibleFeelings]);

  return (
    <section className={styles.page} aria-labelledby="feelings-title">
      <header className={styles.pageHeader}>
        <div className={styles.topline}>
          <PageHeading id="feelings-title">Feelings</PageHeading>
          <div className={styles.actions}>
            <ActionLink className={styles.action} to="/alexithymia-support">Support</ActionLink>
            <ActionLink className={styles.action} to="/inventory/journal">Journal</ActionLink>
          </div>
        </div>
      </header>

      <section className={styles.magnetSection} aria-labelledby="feelings-list">
        <Surface material="printedSection" as="header" className={styles.sectionHeader}>
          <SectionHeading id="feelings-list" className={styles.sectionTitle}>
            <ActionLink
              className={styles.wheelLink}
             
              to="/feelings/emotions-wheel"
              aria-label="Open interactive emotions wheel"
              title="Open interactive emotions wheel"
            >
              <WheelMark className={styles.wheelIcon} />
              <span>Emotion wheel</span>
            </ActionLink>
          </SectionHeading>
          <ActionLink className={styles.altLink} to="/feelings/body-cues" aria-label="Open body cues page">
            Body cues
          </ActionLink>
        </Surface>

        <CatalogToolbar
          searchLabel="Search feelings"
          query={query}
          onQueryChange={setQuery}
          onShuffle={() => setShuffleVersion((current) => current + 1)}
        />

        {items.length ? (
          <div className={styles.boardWrapper}>
            <MagnetBoard
              items={items}
              playMode={playMode}
              onPlayModeChange={setPlayMode}
              storageKey={normalizedQuery ? `feelings-search:${normalizedQuery}` : '/feelings/:0'}
              shuffleVersion={shuffleVersion}
              ariaLabel="Feelings magnet board"
            />
          </div>
        ) : (
          <EmptyState>No feelings match “{query}”.</EmptyState>
        )}
        <p className="visually-hidden" aria-live="polite">
          Showing {items.length} of {feelings.length} feelings.
        </p>
      </section>
    </section>
  );
}
