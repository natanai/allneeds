import { useMemo, useState } from 'react';

import { PageHeading, CatalogToolbar, EmptyState, PrintedNote, MagnetBoard, catalogMagnetItem } from '../../ui';
import { fauxFeelings } from '../../data/catalog';
import { readBrowseQuery, writeBrowseQuery } from '../../persistence/browseState';
import { readMagnetPlayPreference } from '../../persistence/magnetLayoutStore';
import styles from './FauxFeelingsPage.module.css';

export function FauxFeelingsPage() {
  const [query, setQueryState] = useState(() => readBrowseQuery('faux-feelings'));
  const [playMode, setPlayMode] = useState(() => readMagnetPlayPreference('/faux-feelings/:0'));
  const [shuffleVersion, setShuffleVersion] = useState(0);
  const normalizedQuery = query.trim().toLocaleLowerCase();
  const setQuery = (value: string) => setQueryState(writeBrowseQuery('faux-feelings', value));
  const visible = useMemo(
    () => normalizedQuery
      ? fauxFeelings.filter((feeling) => feeling.title.toLocaleLowerCase().includes(normalizedQuery))
      : fauxFeelings,
    [normalizedQuery],
  );
  const items = useMemo(() => visible.map(word => catalogMagnetItem('fauxFeeling', word)), [visible]);

  return (
    <section className={styles.page} aria-labelledby="faux-feelings-title">
      <header className={styles.pageHeader}>
        <PageHeading id="faux-feelings-title">Faux Feelings</PageHeading>
        <PrintedNote size="body">Faux feelings (sometimes called evaluations) are often the first stories that surface. Follow them to the feelings and needs underneath.</PrintedNote>
      </header>

      <section className={styles.magnetSection} aria-label="Faux Feelings magnets">
        <CatalogToolbar
          searchLabel="Search faux feelings"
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
              storageKey={normalizedQuery ? `faux-feelings-search:${normalizedQuery}` : '/faux-feelings/:0'}
              shuffleVersion={shuffleVersion}
              ariaLabel="Faux Feelings magnet board"
            />
          </div>
        ) : <EmptyState>No faux feelings match “{query}”.</EmptyState>}
        <p className="visually-hidden" aria-live="polite">Showing {items.length} of {fauxFeelings.length} faux feelings.</p>
      </section>
    </section>
  );
}
