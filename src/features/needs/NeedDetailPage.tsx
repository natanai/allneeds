import { PrintedNote, FieldCaption, LineIcon, PageHeading, SectionHeading, StrategyDeck, StrategyCard, StrategyCardTitle, Action, ActionLink, Surface, Notice, DisclosureTrigger, ReferenceLink, Disclosure } from '../../ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, FormEvent } from 'react';
import { useParams } from 'react-router';

import {
  loadSharedFeedResources,
  readSharedFeedResources,
} from '../../app/appResources';
import type { SharedFeedResources, SharedFeedStrategy } from '../../app/appResources';
import { SaveControl } from '../../components/forms/SaveControl';
import { ShuffleButton } from '../../components/forms/ShuffleButton';
import { assetPath, needsBySlug, strategiesBySlug } from '../../data/catalog';
import type { Strategy } from '../../domain/models';
import {
  clearNeedStrategyDraft,
  readNeedStrategyDraft,
  writeNeedStrategyDraft,
} from '../../persistence/workflowDrafts';
import type { NeedStrategyDraft } from '../../persistence/workflowDrafts';
import { useWorkflowDraftPersistence } from '../../persistence/useWorkflowDraftPersistence';
import {
  notifySharedStrategyAdded,
  saveCurrentBrowserToProfile,
  useBlueskySession,
} from '../account/blueskyAccount';
import {
  normalizeSharedStrategyNeeds,
  sharedStrategyClientKey,
  sharedStrategyContentKey,
  sharedStrategyDeckSlug,
  sharedStrategyOwnerDid,
  sharedStrategySupportsNeed,
  sharedStrategyToNeedStrategy,
} from '../feed/sharedStrategyModel';
import {
  createCatalogInventoryEntry,
  createPersonalInventoryEntry,
  createSharedInventoryEntry,
  inventoryHasStrategy,
  isDuplicateStrategy,
  readInventory,
  writeInventory,
} from '../inventory/inventoryRepository';
import type { InventoryStrategy } from '../inventory/inventoryRepository';
import { StrategyForm } from '../inventory/StrategyForm';
import { NeedFunctionLenses } from './NeedFunctionLenses';
import styles from './NeedDetailPage.module.css';

type Feedback = { kind: 'success' | 'warning' | 'error'; message: string } | null;
const EMPTY_SHARED_FEED: SharedFeedResources = { strategies: [], error: '' };

function shuffled<T>(values: T[]) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other]!, copy[index]!];
  }
  return copy;
}

function strategyDeckPriority(strategy: Strategy) {
  const hasNamedContributor = strategy.provenance === 'user' && Boolean(strategy.contributor?.name?.trim());
  if (hasNamedContributor) return 0;
  if (strategy.provenance === 'user') return 1;
  return 2;
}

function prioritizeStrategiesForDeck(strategies: Strategy[]) {
  return [...strategies].sort((left, right) => strategyDeckPriority(left) - strategyDeckPriority(right));
}

function contributorLabel(strategy: Strategy) {
  return [strategy.contributor?.name, strategy.contributor?.location].filter(Boolean).join(' • ');
}

function emptyNeedStrategyDraft(needSlug: string): NeedStrategyDraft {
  return {
    title: '',
    description: '',
    selectedNeeds: needSlug ? [needSlug] : [],
    firstName: '',
    location: '',
  };
}

function sameOrder(left: string[], right: string[]) {
  return left.length === right.length && left.every((value, index) => value === right[index]);
}

export function NeedDetailPage() {
  const session = useBlueskySession();
  const { slug = '' } = useParams();
  const need = needsBySlug.get(slug);
  const [publicFeed, setPublicFeed] = useState<SharedFeedResources>(
    () => readSharedFeedResources('public', 'recent') ?? EMPTY_SHARED_FEED,
  );
  const canonicalStrategies = useMemo(
    () => need?.strategies
      .map((reference) => strategiesBySlug.get(reference.slug))
      .filter((strategy): strategy is Strategy => Boolean(strategy)) ?? [],
    [need],
  );
  const sharedStrategiesForNeed = useMemo(
    () => publicFeed.strategies
      .filter((strategy) => strategy.visibility === undefined || strategy.visibility === 'public')
      .filter((strategy) => sharedStrategySupportsNeed(strategy, slug)),
    [publicFeed.strategies, slug],
  );
  const sharedStrategyCards = useMemo(
    () => sharedStrategiesForNeed.map(sharedStrategyToNeedStrategy),
    [sharedStrategiesForNeed],
  );
  const availableStrategies = useMemo(() => {
    const liveContent = new Set(sharedStrategyCards.map(sharedStrategyContentKey));
    const canonicalWithoutLiveDuplicates = canonicalStrategies.filter(
      (strategy) => strategy.provenance === 'system' || !liveContent.has(sharedStrategyContentKey(strategy)),
    );
    return prioritizeStrategiesForDeck([...sharedStrategyCards, ...canonicalWithoutLiveDuplicates]);
  }, [canonicalStrategies, sharedStrategyCards]);
  const strategyMap = useMemo(
    () => new Map(availableStrategies.map((strategy) => [strategy.slug, strategy])),
    [availableStrategies],
  );
  const sharedByDeckSlug = useMemo(
    () => new Map(sharedStrategiesForNeed.map((strategy) => [sharedStrategyDeckSlug(strategy), strategy])),
    [sharedStrategiesForNeed],
  );
  const defaultStrategyOrder = useMemo(
    () => availableStrategies.map((strategy) => strategy.slug),
    [availableStrategies],
  );
  const defaultOrderSignature = defaultStrategyOrder.join('\u0000');
  const [strategyOrder, setStrategyOrder] = useState<string[]>(() => defaultStrategyOrder);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showAll, setShowAll] = useState(false);
  const shuffledRef = useRef(false);
  const [inventory, setInventory] = useState<InventoryStrategy[]>(readInventory);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [formFeedback, setFormFeedback] = useState<Feedback>(null);
  const [formDraft, setFormDraft] = useState<NeedStrategyDraft>(
    () => readNeedStrategyDraft(slug) ?? emptyNeedStrategyDraft(slug),
  );
  const writeCurrentDraft = useCallback(
    (draft: NeedStrategyDraft) => writeNeedStrategyDraft(slug, draft),
    [slug],
  );
  const formDraftRef = useWorkflowDraftPersistence(formDraft, writeCurrentDraft);

  useEffect(() => {
    let cancelled = false;
    const cached = readSharedFeedResources('public', 'recent');
    if (cached) setPublicFeed(cached);
    void loadSharedFeedResources('public', 'recent').then((next) => {
      if (!cancelled) setPublicFeed(next);
    });
    return () => { cancelled = true; };
  }, [slug]);

  useEffect(() => {
    shuffledRef.current = false;
    setActiveIndex(0);
    setShowAll(false);
    setFeedback(null);
    setFormFeedback(null);
  }, [slug]);

  useEffect(() => {
    const activeSlug = strategyOrder[activeIndex] ?? '';
    const existing = strategyOrder.filter((strategySlug) => strategyMap.has(strategySlug));
    const next = shuffledRef.current
      ? [...existing, ...defaultStrategyOrder.filter((strategySlug) => !existing.includes(strategySlug))]
      : defaultStrategyOrder;
    if (!sameOrder(strategyOrder, next)) setStrategyOrder(next);
    if (activeSlug) {
      const preservedIndex = next.indexOf(activeSlug);
      if (preservedIndex >= 0 && preservedIndex !== activeIndex) setActiveIndex(preservedIndex);
      else if (preservedIndex < 0) setActiveIndex(0);
    } else if (activeIndex !== 0) {
      setActiveIndex(0);
    }
    // Reconcile only when the available deck changes. Including the deck state here
    // would turn this reconciliation into a second ordering authority after Shuffle.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultOrderSignature]);

  useEffect(() => {
    const restored = readNeedStrategyDraft(slug) ?? emptyNeedStrategyDraft(slug);
    formDraftRef.current = restored;
    setFormDraft(restored);
  }, [formDraftRef, slug]);



  if (!need) {
    return (
      <section className={styles.notFound}>
        <PageHeading>Need not found</PageHeading>
        <p>That need is not in the current catalog.</p>
        <ActionLink material="text" to="/needs">Return to needs</ActionLink>
      </section>
    );
  }

  const orderedStrategies = strategyOrder
    .map((strategySlug) => strategyMap.get(strategySlug))
    .filter((strategy): strategy is Strategy => Boolean(strategy));

  const persistEntry = (entry: InventoryStrategy, duplicateMessage: string, successMessage: string) => {
    if (isDuplicateStrategy(inventory, entry.title, entry.needSlugs)
      && !window.confirm(duplicateMessage)) {
      setFeedback({ kind: 'warning', message: 'Skipped saving duplicate strategy.' });
      return false;
    }
    const next = writeInventory([...inventory, entry]);
    setInventory(next);
    setFeedback({ kind: 'success', message: successMessage });
    return true;
  };

  const saveCatalogStrategy = async (strategy: Strategy, saveToProfile = false) => {
    const entry = createCatalogInventoryEntry({
      strategy,
      needSlug: need.slug,
      needTitle: `Need for ${need.title}`,
    });
    const saved = persistEntry(
      entry,
      'You already saved a strategy with this title for this need. Save another copy?',
      `Saved “${strategy.title}” to your device for ${need.title}${saveToProfile ? ' and preparing profile sync' : ''}.`,
    );
    if (!saved || !saveToProfile) return;
    try {
      const result = await saveCurrentBrowserToProfile();
      setFeedback({ kind: 'success', message: `Saved “${strategy.title}” to your profile and device.${result.strategiesSynced ? '' : ' Shared strategy sync needs another try.'}` });
    } catch {
      setFeedback({ kind: 'warning', message: `Saved “${strategy.title}” to this device, but profile sync did not finish.` });
    }
  };

  const saveSharedStrategy = async (
    strategy: Strategy,
    shared: SharedFeedStrategy,
    saveToProfile = false,
  ) => {
    const strategyId = String(shared.id);
    const clientKey = sharedStrategyClientKey(shared);
    const isOwned = Boolean(session && clientKey && sharedStrategyOwnerDid(shared) === session.did);
    const hasOwnedEntry = isOwned && inventory.some((entry) => entry.personal && entry.id === clientKey);
    if (inventoryHasStrategy(inventory, strategyId) || hasOwnedEntry) {
      setFeedback({ kind: 'success', message: `“${strategy.title}” is already saved on this device.` });
      if (saveToProfile && session) {
        try {
          const result = await saveCurrentBrowserToProfile();
          setFeedback({ kind: 'success', message: `“${strategy.title}” is saved to your profile and device.${result.strategiesSynced ? '' : ' Shared strategy sync needs another try.'}` });
        } catch {
          setFeedback({ kind: 'warning', message: `“${strategy.title}” is on this device, but profile sync did not finish.` });
        }
      }
      return;
    }
    if (isOwned) {
      setFeedback({
        kind: 'warning',
        message: `“${strategy.title}” belongs to your profile. Load your profile from Menu → Account & data before editing or saving it here.`,
      });
      return;
    }
    const entry = createSharedInventoryEntry({
      id: strategyId,
      title: strategy.title,
      description: strategy.summary,
      needSlugs: normalizeSharedStrategyNeeds(shared),
      visibility: shared.visibility,
      contributor: strategy.contributor,
    });
    const saved = persistEntry(
      entry,
      'You already saved a strategy with this title for this need. Save another copy?',
      `Saved “${strategy.title}” to your device${saveToProfile ? ' and preparing profile sync' : ''}.`,
    );
    if (!saved) return;
    if (session) {
      void notifySharedStrategyAdded(strategyId).catch(() => undefined);
    }
    if (!saveToProfile) return;
    try {
      const result = await saveCurrentBrowserToProfile();
      setFeedback({ kind: 'success', message: `Saved “${strategy.title}” to your profile and device.${result.strategiesSynced ? '' : ' Shared strategy sync needs another try.'}` });
    } catch {
      setFeedback({ kind: 'warning', message: `Saved “${strategy.title}” to this device, but profile sync did not finish.` });
    }
  };

  const handlePersonalStrategy = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const saveToProfile = submitter?.value === 'profile';
    const title = formDraft.title.trim();
    const description = formDraft.description.trim();
    const selectedNeedSlugs = formDraft.selectedNeeds.filter(Boolean);
    if (!title || !description || !selectedNeedSlugs.length) {
      setFormFeedback({
        kind: 'error',
        message: 'Please share a strategy name, description, and at least one need before saving.',
      });
      return;
    }
    const primaryNeed = needsBySlug.get(selectedNeedSlugs[0] ?? '') ?? need;
    const formData = new FormData(event.currentTarget);
    const requestedVisibility = formData.get('strategy-visibility');
    const visibility = requestedVisibility === 'public'
      ? 'public'
      : session && requestedVisibility === 'followers'
        ? 'followers'
        : 'private';
    const entry = createPersonalInventoryEntry({
      title,
      description,
      needSlugs: selectedNeedSlugs,
      needTitle: primaryNeed.title,
      firstName: formDraft.firstName,
      location: formDraft.location,
      visibility,
      shareWithNat: formData.get('share-with-nat') === 'yes',
    });
    if (isDuplicateStrategy(inventory, entry.title, entry.needSlugs)
      && !window.confirm('You already saved a strategy with this title for one of the selected needs. Save another copy?')) {
      setFormFeedback({ kind: 'warning', message: 'Skipped saving duplicate strategy.' });
      return;
    }
    const next = writeInventory([...inventory, entry]);
    setInventory(next);
    setFormFeedback({ kind: 'success', message: `Saved “${title}” to your device${saveToProfile ? ' and preparing profile sync' : ''}.` });
    if (saveToProfile) {
      try {
        const result = await saveCurrentBrowserToProfile();
        setFormFeedback({ kind: 'success', message: `Saved “${title}” to your profile and device.${result.strategiesSynced ? '' : ' Shared strategy sync needs another try.'}` });
      } catch {
        setFormFeedback({ kind: 'warning', message: `Saved “${title}” to this device, but profile sync did not finish.` });
      }
    }
    const empty = emptyNeedStrategyDraft(need.slug);
    formDraftRef.current = empty;
    clearNeedStrategyDraft(need.slug);
    setFormDraft(empty);
  };

  const move = (offset: number) => {
    if (!orderedStrategies.length) return;
    setActiveIndex((current) => (current + offset + orderedStrategies.length) % orderedStrategies.length);
  };

  const iconStyle = {
    '--need-icon': `url("${assetPath(`icons/needs/${need.slug}.svg`)}")`,
  } as CSSProperties;

  return (
    <article className={styles.page} aria-labelledby="need-title">
      <Surface material="paper" data-material-group="sheet">
      <header className={styles.pageHeader} data-material-part="heading">
        <PageHeading id="need-title" className={styles.pageTitle}>
          <span className={styles.titleIcon} style={iconStyle} aria-hidden="true" />
          <span>Need for {need.title}</span>
        </PageHeading>
      </header>

      {need.evidence && (need.evidence.claimSummary || need.evidence.narrative || need.evidence.sources.length) ? (
        <Surface as="section" material="paper" className={styles.evidence} data-material-part="body" aria-labelledby="need-evidence-heading">
          <SectionHeading id="need-evidence-heading">Evidence</SectionHeading>
          {need.evidence.claimSummary ? <PrintedNote size="body">{need.evidence.claimSummary}</PrintedNote> : null}
          {need.evidence.narrative ? (
            <Disclosure className={styles.details}>
              <DisclosureTrigger>Details<span className="visually-hidden"> about the evidence</span></DisclosureTrigger>
              <Surface className={styles.rewrite} material="printedSection">
                {need.evidence.narrative.split(/\n{2,}/).map((paragraph, index) => (
                  <PrintedNote size="body" key={`${need.slug}-evidence-${index}`}>{paragraph}</PrintedNote>
                ))}
              </Surface>
            </Disclosure>
          ) : null}
          {need.evidence.sources.length ? (
            <div className={styles.sources}>
              <SectionHeading as="h3">Supporting sources</SectionHeading>
              <div className={styles.citationRow} aria-label="Supporting sources">
                {need.evidence.sources.map((source, index) => (
                  <span key={`${source.url}-${index}`}>[<ReferenceLink href={source.url} target="_blank" rel="noreferrer noopener" title={source.description}>{index + 1}</ReferenceLink>]</span>
                ))}
              </div>
              <Disclosure className={styles.details}>
                <DisclosureTrigger>Citations</DisclosureTrigger>
                <ol className={styles.citationList}>
                  {need.evidence.sources.map((source, index) => (
                    <li key={`${source.url}-full-${index}`}>
                      <FieldCaption>{index + 1}.</FieldCaption>
                      <div className={styles.citationBody}>
                        {source.description ? <PrintedNote as="span">{source.description}</PrintedNote> : null}
                        <ReferenceLink href={source.url} target="_blank" rel="noreferrer noopener">{source.url}</ReferenceLink>
                      </div>
                    </li>
                  ))}
                </ol>
              </Disclosure>
            </div>
          ) : null}
        </Surface>
      ) : null}

      </Surface>

      <NeedFunctionLenses lenses={need.evidence?.lenses ?? []} />

      <section className={styles.strategySection} aria-labelledby="strategy-heading">
        <div className={styles.strategySectionHeader}>
          <SectionHeading id="strategy-heading">Strategies</SectionHeading>
          {orderedStrategies.length ? (
            <div className={styles.deckHeader} aria-label="Strategy browsing controls">
              <ShuffleButton label="Shuffle strategy cards" onClick={() => {
                shuffledRef.current = true;
                setStrategyOrder((current) => shuffled(current));
                setActiveIndex(0);
              }} />
              <Action type="button" aria-pressed={showAll} onClick={() => setShowAll((current) => !current)}>
                <LineIcon name={showAll ? 'stack' : 'list'} />{showAll ? 'View one at a time' : 'View all'}
              </Action>
            </div>
          ) : null}
        </div>

        {orderedStrategies.length ? (
          <>
            <StrategyDeck key={slug} list={showAll} count={orderedStrategies.length} activeIndex={activeIndex} onMove={move}>
                {orderedStrategies.map((strategy, index) => {
                  const nextIndex = (activeIndex + 1) % orderedStrategies.length;
                  const previousIndex = (activeIndex - 1 + orderedStrategies.length) % orderedStrategies.length;
                  const position = index === activeIndex ? 'active'
                    : index === nextIndex ? 'next'
                      : index === previousIndex ? 'prev' : 'hidden';
                  const shared = sharedByDeckSlug.get(strategy.slug);
                  const contributor = contributorLabel(strategy);
                  const isOwner = Boolean(shared && session && sharedStrategyOwnerDid(shared) === session.did);
                  const clientKey = shared ? sharedStrategyClientKey(shared) : '';
                  const saved = inventoryHasStrategy(inventory, shared ? String(shared.id) : strategy.slug)
                    || Boolean(isOwner && clientKey && inventory.some((entry) => entry.personal && entry.id === clientKey));
                  return (
                    <StrategyCard
                      key={strategy.slug}
                      className={styles.strategyCard}
                      data-position={position}
                      data-strategy-slug={strategy.slug}
                      aria-hidden={!showAll && position !== 'active' ? true : undefined}
                      inert={!showAll && position !== 'active' ? true : undefined}
                    >
                      <StrategyCardTitle>{strategy.title}</StrategyCardTitle>
                      <div className={styles.cardBody} data-deck-card-body>
                        <PrintedNote size="body">{strategy.summary}</PrintedNote>
                      </div>
                      {strategy.provenance === 'user' && contributor ? (
                        <div className={styles.cardActions} aria-label="Strategy contributor">
                          <PrintedNote as="span" size="caption">{contributor}</PrintedNote>
                        </div>
                      ) : null}
                      {strategy.provenance === 'system' && strategy.evidence ? (
                        <div className={styles.cardActions} aria-label="Strategy citation">
                          <PrintedNote as="span" size="caption">
                            <ReferenceLink
                              href={strategy.evidence.url}
                              target="_blank"
                              rel="noreferrer noopener"
                              title={strategy.evidence.description}
                              aria-label={strategy.evidence.description
                                ? `Supporting source: ${strategy.evidence.description}`
                                : 'Supporting source'}
                            >
                              Supporting source ↗
                            </ReferenceLink>
                          </PrintedNote>
                        </div>
                      ) : null}
                      <div className={styles.cardActions}>
                        {isOwner && clientKey ? (
                          <ActionLink material="key"
                            to={`/inventory?edit=${encodeURIComponent(clientKey)}`}
                            aria-label={`Edit ${strategy.title}`}
                          ><LineIcon name="edit" />Edit</ActionLink>
                        ) : null}
                        <SaveControl
                          type="button"
                          target="device"
                          compact
                          saved={saved}
                          onClick={() => void (shared
                            ? saveSharedStrategy(strategy, shared)
                            : saveCatalogStrategy(strategy))}
                        />
                        <SaveControl
                          type="button"
                          target="profile"
                          compact
                          disabled={!session}
                          onClick={() => void (shared
                            ? saveSharedStrategy(strategy, shared, true)
                            : saveCatalogStrategy(strategy, true))}
                        />
                      </div>
                    </StrategyCard>
                  );
                })}
            </StrategyDeck>
          </>
        ) : <PrintedNote>No shared strategies have been added for this need yet.</PrintedNote>}

        {feedback ? <Notice tone={feedback.kind} role="status">{feedback.message}</Notice> : null}
      </section>

      <section className={styles.suggestion} aria-labelledby="suggestion-heading">
        <SectionHeading id="suggestion-heading">Add a strategy</SectionHeading>
        <StrategyForm
          id="suggestion-form"
          needsLabelId="need-strategy-needs-label"
          draft={formDraft}
          signedIn={Boolean(session)}
          onDraftChange={setFormDraft}
          onSubmit={handlePersonalStrategy}
        />
        {formFeedback ? <Notice tone={formFeedback.kind} role="status">{formFeedback.message}</Notice> : null}
      </section>
    </article>
  );
}
