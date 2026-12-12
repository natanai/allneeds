import { useInventory } from '../inventory/useInventory';
import { PageHeading, StrategyCard, StrategyCardTitle, Action, SelectField, Surface, Notice, ActionLink, DisclosureTrigger, Disclosure, LineIcon, VisibilityMark, DisclosurePanel, PrintedNote, FieldCaption } from '../../ui';
import { useEffect, useMemo, useState } from 'react';

import { SaveControl } from '../../components/forms/SaveControl';
import {
  loadSharedFeedResources,
  readSharedFeedResources,
  readSharedFeedUpdatedAt,
} from '../../app/appResources';
import type { SharedFeedStrategy } from '../../app/appResources';
import { notifySharedStrategyAdded, useBlueskySession } from '../account/blueskyAccount';
import {
  createSharedInventoryEntry,
  inventoryHasStrategy,
  readInventory,
  addInventoryStrategy,
  removeInventoryStrategies,
} from '../inventory/inventoryRepository';
import {
  hideSharedStrategy,
  loadHiddenSharedStrategies,
  restoreSharedStrategy,
} from './sharedStrategyModeration';
import {
  normalizeSharedStrategyNeeds,
  sharedStrategyClientKey,
  sharedStrategyContributorLocation,
  sharedStrategyOwnerDid,
} from './sharedStrategyModel';
import styles from './FeedPage.module.css';

function formatDate(value?: string) {
  if (!value) return '';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ''
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function formatTime(value: string) {
  const date = new Date(value);
  return new Intl.DateTimeFormat(undefined, {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  }).format(date);
}

function initialFeed(scope: string, sort: string) {
  return readSharedFeedResources(scope, sort) ?? {
    strategies: [],
    error: '',
  };
}

export function FeedPage() {
  const session = useBlueskySession();
  const [scope, setScope] = useState('public');
  const [sort, setSort] = useState('recent');
  const [reviewHidden, setReviewHidden] = useState(false);
  const [feed, setFeed] = useState(() => initialFeed('public', 'recent'));
  const [loading, setLoading] = useState(() => !readSharedFeedResources('public', 'recent'));
  const [feedUpdatedAt, setFeedUpdatedAt] = useState(() => readSharedFeedUpdatedAt('public', 'recent'));
  const [statusOverride, setStatusOverride] = useState('');
  const inventory = useInventory();
  const savedIds = useMemo(() => new Set(inventory.flatMap((item) => [
    item.strategySlug,
    item.personal ? item.id : '',
  ]).filter(Boolean).map((value) => value.toLocaleLowerCase())), [inventory]);

  useEffect(() => {
    let cancelled = false;
    setStatusOverride('');

    if (reviewHidden) {
      if (!session?.admin) {
        setReviewHidden(false);
        return () => { cancelled = true; };
      }
      setLoading(true);
      void loadHiddenSharedStrategies().then((strategies) => {
        if (cancelled) return;
        setFeed({ strategies, error: '' });
        setLoading(false);
      }).catch((error: unknown) => {
        if (cancelled) return;
        setFeed({ strategies: [], error: error instanceof Error ? error.message : 'Unable to load hidden community strategies.' });
        setLoading(false);
      });
      return () => { cancelled = true; };
    }

    const cached = readSharedFeedResources(scope, 'recent');
    if (cached) {
      setFeed(cached);
      setLoading(false);
    } else {
      setLoading(true);
    }
    void loadSharedFeedResources(scope, 'recent').then((next) => {
      if (cancelled) return;
      setFeed(next);
      setFeedUpdatedAt(readSharedFeedUpdatedAt(scope, 'recent'));
      setLoading(false);
    });
    return () => { cancelled = true; };
  }, [reviewHidden, scope, session?.admin]);

  useEffect(() => {
    if (!session && scope === 'follows') setScope('public');
    if (!session?.admin && reviewHidden) setReviewHidden(false);
  }, [reviewHidden, scope, session]);

  async function save(strategy: SharedFeedStrategy) {
    const strategyId = String(strategy.id);
    const current = readInventory();
    const clientKey = sharedStrategyClientKey(strategy);
    const isOwned = Boolean(session && clientKey && sharedStrategyOwnerDid(strategy) === session.did);
    const hasOwnedEntry = isOwned && current.some((entry) => entry.personal && entry.id === clientKey);
    if (inventoryHasStrategy(current, strategyId) || hasOwnedEntry) {
      const matches = current.filter(entry => entry.strategySlug === strategyId.toLocaleLowerCase() || Boolean(isOwned && entry.personal && entry.id === clientKey));
      if ((matches.length > 1 || matches.some(entry => entry.personal)) &&
        !window.confirm(`Remove ${matches.length > 1 ? 'all saved copies of ' : ''}“${strategy.title || 'this strategy'}” from your bag?`)) return;
      try { removeInventoryStrategies(matches.map(entry => entry.id)); }
      catch { setStatusOverride('Could not remove this strategy. Browser storage is unavailable.'); return; }
      setStatusOverride('');
      return;
    }
    if (isOwned) {
      setStatusOverride('This strategy belongs to your profile. Load your profile from Menu → Account & data before editing it.');
      return;
    }
    const contributorName = strategy.contributor?.name?.trim() || '';
    const contributorLocation = sharedStrategyContributorLocation(strategy);
    const entry = createSharedInventoryEntry({
      id: strategyId,
      title: strategy.title || 'Untitled strategy',
      description: strategy.body || '',
      needSlugs: normalizeSharedStrategyNeeds(strategy),
      visibility: strategy.visibility,
      contributor: contributorName || contributorLocation ? {
        ...(contributorName ? { name: contributorName } : {}),
        ...(contributorLocation ? { location: contributorLocation } : {}),
      } : undefined,
    });
    try { addInventoryStrategy(entry); }
    catch { setStatusOverride('Could not add this strategy. Browser storage is unavailable or full.'); return; }
    setStatusOverride('Added to your bag.');
    if (!session) return;
    try { await notifySharedStrategyAdded(strategyId); }
    catch { setStatusOverride('Added to your bag. Shared add count could not be updated.'); }
  }

  async function hide(strategy: SharedFeedStrategy) {
    const title = strategy.title || 'this strategy';
    if (!window.confirm(`Hide “${title}” from community discovery? The author keeps their strategy and sharing setting.`)) return;
    setStatusOverride(`Hiding “${title}”…`);
    try {
      await hideSharedStrategy(strategy.id);
      const next = await loadSharedFeedResources(scope, 'recent', true);
      setFeed(next);
      setStatusOverride(`“${title}” is hidden from community discovery.`);
    } catch (error) {
      setStatusOverride(error instanceof Error ? error.message : 'Unable to hide this strategy from the community.');
    }
  }

  async function restore(strategy: SharedFeedStrategy) {
    const title = strategy.title || 'this strategy';
    setStatusOverride(`Restoring “${title}”…`);
    try {
      await restoreSharedStrategy(strategy.id);
      const strategies = await loadHiddenSharedStrategies();
      setFeed({ strategies, error: '' });
      setStatusOverride(`“${title}” is available to the community again according to its sharing setting.`);
    } catch (error) {
      setStatusOverride(error instanceof Error ? error.message : 'Unable to restore this strategy to the community.');
    }
  }

  async function refreshFeed() {
    setLoading(true);
    setStatusOverride('Refreshing shared strategies…');
    const next = await loadSharedFeedResources(scope, 'recent', true);
    setFeed(next);
    setFeedUpdatedAt(readSharedFeedUpdatedAt(scope, 'recent'));
    setLoading(false);
    setStatusOverride(next.error || `Shared strategies refreshed at ${formatTime(new Date().toISOString())}.`);
  }

  const displayedStrategies = useMemo(() => {
    if (sort !== 'popular') return feed.strategies;
    return [...feed.strategies].sort((left, right) => {
      const popularity = (right.addCount ?? 0) - (left.addCount ?? 0);
      if (popularity) return popularity;
      const recency = Date.parse(right.updatedAt ?? right.createdAt ?? '')
        - Date.parse(left.updatedAt ?? left.createdAt ?? '');
      if (Number.isFinite(recency) && recency) return recency;
      return String(right.id).localeCompare(String(left.id));
    });
  }, [feed.strategies, sort]);

  const emptyMessage = reviewHidden
    ? 'No strategies are currently hidden by moderation.'
    : 'No shared strategies found for this view yet.';
  const status = statusOverride
    || (loading
      ? 'Loading…'
      : feed.error || (!feed.strategies.length
        ? emptyMessage
        : !reviewHidden && feedUpdatedAt ? `Last refreshed at ${formatTime(feedUpdatedAt)}.` : ''));

  return (
    <div className={styles.page}>
      <Surface as="header" className={styles.header} material="paperHeading">
        <div>
          <PageHeading>Shared strategies</PageHeading>
          <PrintedNote size="caption">{reviewHidden ? 'Hidden community strategies' : 'Strategies shared by the community'}</PrintedNote>
        </div>
      </Surface>

      <Surface as="section" className={styles.controls} material="paper" aria-label="Shared strategy filters">
        {!reviewHidden ? (
          <div className={styles.controlRow}>
            <label>
              <FieldCaption>Show</FieldCaption>
              <SelectField value={scope} onChange={(event) => setScope(event.target.value)}>
                <option value="follows" disabled={!session}>From people you follow</option>
                <option value="public">Everyone</option>
              </SelectField>
            </label>
            <label>
              <FieldCaption>Sort by</FieldCaption>
              <SelectField value={sort} onChange={(event) => setSort(event.target.value)}>
                <option value="recent">Recent</option>
                <option value="popular">Most saved</option>
              </SelectField>
            </label>
            <Action
              className={styles.refreshButton}
              material="key" size="icon"
              disabled={loading}
              onClick={() => void refreshFeed()}
              aria-label="Refresh shared strategies"
              title="Refresh shared strategies"
            >
              <LineIcon name="refresh" spinning={loading} />
            </Action>
          </div>
        ) : <FieldCaption className={styles.adminReviewLabel}>Admin review · hidden from community</FieldCaption>}
        {session?.admin ? (
          <Action className={styles.adminReviewButton} type="button" onClick={() => setReviewHidden((current) => !current)}>
            {reviewHidden ? 'Back to community feed' : 'Review hidden strategies'}
          </Action>
        ) : null}
        <div className={styles.controlMeta}>
          {status ? <Notice>{status}</Notice> : null}
          {!reviewHidden ? (
            <PrintedNote size="caption" className={styles.authHint}>
              {session
                ? 'Following is available while you are signed in.'
                : 'Following requires Bluesky sign-in in Menu → Account & data.'}
            </PrintedNote>
          ) : null}
        </div>
      </Surface>

      <section
        className={styles.feed}
        aria-label={reviewHidden ? 'Hidden community strategies' : 'Shared strategies'}
        role="feed"
      >
        {displayedStrategies.map((strategy, index) => {
          const contributorName = strategy.contributor?.name?.trim() || '';
          const contributorLocation = sharedStrategyContributorLocation(strategy);
          const timestamp = formatDate(strategy.createdAt);
          const contributorLabel = contributorName
            ? `by ${contributorName}${contributorLocation ? ` • ${contributorLocation}` : ''}`
            : contributorLocation;
          const strategyNeeds = normalizeSharedStrategyNeeds(strategy);
          const clientKey = sharedStrategyClientKey(strategy);
          const isOwner = Boolean(session && clientKey && sharedStrategyOwnerDid(strategy) === session.did);
          const isSaved = savedIds.has(String(strategy.id).toLocaleLowerCase())
            || Boolean(isOwner && savedIds.has(clientKey.toLocaleLowerCase()));
          const strategyTitle = strategy.title || 'Untitled strategy';
          const visibility = reviewHidden?'hidden':strategy.visibility==='public'?'public':strategy.visibility==='followers'?'followers':'private';
          const visibilityLabel = visibility.charAt(0).toUpperCase()+visibility.slice(1);
          return (
            <StrategyCard
              className={styles.card}
              key={strategy.id}
              aria-posinset={index + 1}
              aria-setsize={displayedStrategies.length}
            >
              <div className={styles.content}>
                <StrategyCardTitle>{strategyTitle}</StrategyCardTitle>
                <div className={styles.body}><PrintedNote>{strategy.body || ''}</PrintedNote></div>
              </div>

              <footer className={styles.cardFooter}>
                <div className={styles.postActions}>
                  <VisibilityMark visibility={visibility} label={`${visibilityLabel} strategy`} />
                  {strategyNeeds.length ? (
                    <Disclosure className={styles.needsMenu}>
                      <DisclosureTrigger aria-label={`Needs supported by ${strategyTitle}`}>Needs</DisclosureTrigger>
                      <DisclosurePanel className={styles.needsPanel}><ul>{strategyNeeds.map((need) => <li key={need}><PrintedNote as="span" size="caption">{need}</PrintedNote></li>)}</ul></DisclosurePanel>
                    </Disclosure>
                  ) : null}
                  {isOwner ? (
                    <ActionLink material="key" size="icon"
                      className={styles.editLink}
                      to={`/inventory?edit=${encodeURIComponent(clientKey)}`}
                      aria-label={`Edit ${strategyTitle}`}
                      title="Edit strategy"
                    >
                      <LineIcon name="edit" />
                    </ActionLink>
                  ) : null}
                  {session?.admin ? (
                    <Disclosure className={styles.adminMenu}>
                      <DisclosureTrigger variant="icon" aria-label={`Admin actions for ${strategyTitle}`} title="Admin actions">⋯</DisclosureTrigger>
                      <DisclosurePanel className={styles.adminMenuPopover}>
                        <Action type="button" onClick={() => void (reviewHidden ? restore(strategy) : hide(strategy))}>
                          {reviewHidden ? 'Restore to community' : 'Hide from community'}
                        </Action>
                      </DisclosurePanel>
                    </Disclosure>
                  ) : null}
                  {!reviewHidden ? (
                    <SaveControl
                      className={styles.feedSave}
                      type="button"
                      compact
                      saved={isSaved}
                      aria-label={isSaved ? `Remove ${strategyTitle} from bag` : `Add ${strategyTitle} to bag`}
                      title={isSaved ? 'Remove from bag' : 'Add to bag'}
                      onClick={() => save(strategy)}
                    />
                  ) : null}
                </div>
                {contributorLabel || timestamp ? (
                  <PrintedNote size="caption" className={styles.authorMeta}>
                    {contributorLabel}
                    {contributorLabel && timestamp ? ' · ' : ''}
                    {timestamp}
                  </PrintedNote>
                ) : null}
              </footer>
            </StrategyCard>
          );
        })}
      </section>
    </div>
  );
}
