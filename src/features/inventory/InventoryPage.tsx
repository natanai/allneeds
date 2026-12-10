import { useInventory } from './useInventory';
import { CloseAction, PrintedNote, PageHeading, SectionHeading, StrategyCard, StrategyCardTitle, Action, ActionLink, ActionAnchor, Field, SearchField, WritingField, Surface, Notice, EmptyState, DisclosureTrigger, Disclosure, VisibilityMark, DisclosurePanel, FieldCaption, LineIcon, CommandCopy, Readout } from '../../ui';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ModalBackdrop } from '../../ui/ModalBackdrop';
import { useDialogFocus } from '../../app/useDialogFocus';
import { useSearchParams } from 'react-router';

import { NeedCatalogPicker } from '../../components/forms/NeedCatalogPicker';
import { needs, needsBySlug } from '../../data/catalog';
import { readInventoryDraft, writeInventoryDraft } from '../../persistence/workflowDrafts';
import type { InventoryDraft } from '../../persistence/workflowDrafts';
import { useWorkflowDraftPersistence } from '../../persistence/useWorkflowDraftPersistence';
import { saveCurrentBrowserToProfile, useBlueskySession } from '../account/blueskyAccount';
import {
  createPersonalInventoryEntry,
  isDuplicateStrategy,
  updateInventoryEntry,
  writeInventory,
} from './inventoryRepository';
import type { InventoryStrategy } from './inventoryRepository';
import { StorageCase, StoragePocket, SatchelPickup } from '../../components/materials/StorageCase';
import { SatchelMark } from '../../components/materials/SatchelMark';
import {
  downloadStrategyForNat,
  personalStrategiesEmailHref,
  PERSONAL_STRATEGIES_EMAIL_ADDRESS,
} from './personalStrategiesExport';
import { StrategyForm } from './StrategyForm';
import strategyFormStyles from './StrategyForm.module.css';
import { StrategySharingFields } from './StrategySharingFields';
import styles from './InventoryPage.module.css';
import popoverStyles from './NeedStrategyPopover.module.css';

type CoverageFilter = 'all' | 'missing' | 'covered';
type InventoryView = 'needs' | 'strategies';
type Feedback = { kind: 'success' | 'warning' | 'error'; message: string } | null;

const inventoryNeeds = [...needs].sort((left, right) => left.title.localeCompare(right.title));

const EMPTY_ADD_DRAFT: InventoryDraft['add'] = {
  title: '', description: '', selectedNeeds: [], firstName: '', location: '',
};

function emptyInventoryDraft(): InventoryDraft {
  return {
    coverageFilter: 'all',
    expandedNeed: null,
    add: { ...EMPTY_ADD_DRAFT, selectedNeeds: [] },
    edit: null,
  };
}

function editDraftForEntry(entry: InventoryStrategy): NonNullable<InventoryDraft['edit']> {
  return {
    id: entry.id,
    title: entry.title,
    description: entry.description,
    selectedNeeds: entry.needSlugs,
    firstName: entry.firstName ?? entry.contributor?.name ?? '',
    location: entry.location ?? entry.contributor?.location ?? '',
    visibility: entry.visibility,
  };
}

type InventoryPageProps = { origin?: DOMRect; onClose: () => void; onCustomize: () => void; editor: ReactNode };

export function InventoryPage({ origin, onClose, onCustomize, editor }: InventoryPageProps) {
  const session = useBlueskySession();
  const [searchParams] = useSearchParams();
  const requestedEditId = searchParams.get('edit')?.trim() ?? '';
  const [initialDraft] = useState(() => readInventoryDraft() ?? emptyInventoryDraft());
  const inventory = useInventory();
  const [view, setView] = useState<InventoryView>('needs');
  const [coverageFilter, setCoverageFilter] = useState<CoverageFilter>(
    initialDraft.coverageFilter === 'hidden' ? 'all' : initialDraft.coverageFilter,
  );
  const [expandedNeed, setExpandedNeed] = useState<string | null>(initialDraft.expandedNeed);
  const [strategyNeedFilter, setStrategyNeedFilter] = useState<string | null>(null);
  const [strategySearch, setStrategySearch] = useState('');
  const [needSearch, setNeedSearch] = useState('');
  const [addDraft, setAddDraft] = useState<InventoryDraft['add']>(initialDraft.add);
  const [editDraft, setEditDraft] = useState<InventoryDraft['edit']>(initialDraft.edit);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [shareEmailReadyFor, setShareEmailReadyFor] = useState<string | null>(null);
  const addFormShellRef = useRef<HTMLDetailsElement>(null);
  const openNeedRef = useRef<HTMLLIElement | null>(null);
  const handledEditIdRef = useRef('');
  const workflowDraft = useMemo<InventoryDraft>(() => ({
    coverageFilter, expandedNeed, add: addDraft, edit: editDraft,
  }), [addDraft, coverageFilter, editDraft, expandedNeed]);
  const workflowDraftRef = useWorkflowDraftPersistence(workflowDraft, writeInventoryDraft);

  const coverage = useMemo(() => {
    const byNeed = new Map<string, InventoryStrategy[]>();
    for (const entry of inventory) {
      for (const slug of new Set(entry.needSlugs)) {
        const pocket = byNeed.get(slug);
        if (pocket) pocket.push(entry);
        else byNeed.set(slug, [entry]);
      }
    }
    const pockets = inventoryNeeds.map(need => ({ need, matching: byNeed.get(need.slug) ?? [] }));
    return [...pockets.filter(pocket => pocket.matching.length), ...pockets.filter(pocket => !pocket.matching.length)];
  }, [inventory]);
  const query = needSearch.trim().toLocaleLowerCase();
  const visibleCoverage = coverage.filter(({ need, matching }) =>
    need.title.toLocaleLowerCase().includes(query)
    && (coverageFilter === 'all' || coverageFilter === (matching.length ? 'covered' : 'missing')));
  const supportedCount = coverage.filter(({ matching }) => matching.length > 0).length;
  const visibleStrategies = useMemo(() => {
    const needFiltered = strategyNeedFilter
      ? inventory.filter((entry) => entry.needSlugs.includes(strategyNeedFilter))
      : inventory;
    const query = strategySearch.trim().toLocaleLowerCase();
    if (!query) return needFiltered;
    return needFiltered.filter((entry) => [
      entry.title,
      entry.description,
      ...entry.needSlugs.map((slug) => needsBySlug.get(slug)?.title ?? slug),
    ].some((value) => value.toLocaleLowerCase().includes(query)));
  }, [inventory, strategyNeedFilter, strategySearch]);
  const selectedStrategyNeed = strategyNeedFilter ? needsBySlug.get(strategyNeedFilter) : undefined;

  const closePocket = useCallback(() => {
    openNeedRef.current?.querySelector('button')?.focus({ preventScroll: true });
    setExpandedNeed(null);
  }, []);

  const dialogRef = useDialogFocus<HTMLElement>({ open: true, restoreFocus: false, onClose: () => {
    const picker = dialogRef.current?.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"][aria-expanded="true"]');
    if (picker) { picker.click(); picker.focus({ preventScroll: true }); }
    else if (expandedNeed) closePocket();
    else onClose();
  } });

  useEffect(() => {
    if (!expandedNeed) return undefined;

    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || openNeedRef.current?.contains(event.target)) return;
      setExpandedNeed(null);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [expandedNeed, closePocket]);

  useEffect(() => {
    if (!requestedEditId || handledEditIdRef.current === requestedEditId) return;
    handledEditIdRef.current = requestedEditId;
    const entry = inventory.find((candidate) => candidate.id === requestedEditId);
    if (!entry) {
      setFeedback({
        kind: 'warning',
        message: 'That strategy belongs to your profile but is not on this device yet. Load your profile from Menu → Account & data, then try Edit again.',
      });
      return;
    }
    setStrategyNeedFilter(null);
    setStrategySearch(entry.title);
    setExpandedNeed(null);
    setView('strategies');
    setEditDraft(editDraftForEntry(entry));
    window.requestAnimationFrame(() => {
      const target = document.getElementById(`inventory-strategy-${entry.id}`);
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      target?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    });
  }, [inventory, requestedEditId]);

  const commit = (items: InventoryStrategy[], message: string) => {
    writeInventory(items);
    setFeedback({ kind: 'success', message });
  };

  const openStrategiesForNeed = (needSlug: string, entryId?: string) => {
    setStrategyNeedFilter(needSlug);
    setStrategySearch('');
    setExpandedNeed(null);
    setView('strategies');
    window.requestAnimationFrame(() => {
      const target = entryId
        ? document.getElementById(`inventory-strategy-${entryId}`)
        : document.getElementById('strategies-list');
      target?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      if (entryId) target?.focus({ preventScroll: true });
    });
  };

  const openPocketForCard = (needSlug: string) => {
    setNeedSearch('');
    setCoverageFilter('all');
    setExpandedNeed(needSlug);
    setView('needs');
    window.requestAnimationFrame(() => document.getElementById(`inventory-need-${needSlug}`)?.focus());
  };

  const openAddForm = (needSlug?: string) => {
    setExpandedNeed(null);
    if (needSlug) setAddDraft((current) => ({ ...current, selectedNeeds: [needSlug] }));
    if (addFormShellRef.current) addFormShellRef.current.open = true;
    window.requestAnimationFrame(() => {
      document.getElementById('inventory-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      document.getElementById('inventory-title')?.focus({ preventScroll: true });
    });
  };

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    const saveToProfile = submitter?.value === 'profile';
    const title = addDraft.title.trim();
    const description = addDraft.description.trim();
    const needSlugs = addDraft.selectedNeeds.filter(Boolean);
    if (!title || !description || !needSlugs.length) {
      setFeedback({ kind: 'error', message: 'Add a strategy name, description, and at least one need.' });
      return;
    }
    if (isDuplicateStrategy(inventory, title, needSlugs)
      && !window.confirm('You already saved a strategy with this title for one of the selected needs. Save another copy?')) {
      setFeedback({ kind: 'warning', message: 'Skipped saving duplicate strategy.' });
      return;
    }
    const primaryNeed = needsBySlug.get(needSlugs[0] ?? '');
    const formData = new FormData(event.currentTarget);
    const requestedVisibility = formData.get('strategy-visibility');
    const visibility = requestedVisibility === 'followers' || requestedVisibility === 'public'
      ? requestedVisibility
      : 'private';
    const entry = createPersonalInventoryEntry({
      title,
      description,
      needSlugs,
      needTitle: primaryNeed?.title ?? 'Need',
      firstName: addDraft.firstName,
      location: addDraft.location,
      visibility,
    });
    commit([...inventory, entry], `Saved “${title}” to this device${saveToProfile ? ' and preparing profile sync' : ''}.`);
    if (saveToProfile) {
      try {
        const result = await saveCurrentBrowserToProfile();
        setFeedback({ kind: 'success', message: `Saved “${title}” to your profile and device.${result.strategiesSynced ? '' : ' Shared strategy sync needs another try.'}` });
      } catch {
        setFeedback({ kind: 'warning', message: `Saved “${title}” to this device, but profile sync did not finish.` });
      }
    }
    const emptyAdd = { ...EMPTY_ADD_DRAFT, selectedNeeds: [] };
    workflowDraftRef.current = { ...workflowDraftRef.current, add: emptyAdd };
    setAddDraft(emptyAdd);
    setStrategyNeedFilter(null);
    setView('strategies');
  };

  const updateEntry = async (event: FormEvent<HTMLFormElement>, entry: InventoryStrategy) => {
    event.preventDefault();
    const title = editDraft?.id === entry.id ? editDraft.title.trim() : '';
    const description = editDraft?.id === entry.id ? editDraft.description.trim() : '';
    const needSlugs = editDraft?.id === entry.id ? editDraft.selectedNeeds.filter(Boolean) : [];
    if (!title || !description || !needSlugs.length) {
      setFeedback({ kind: 'error', message: 'Add a strategy name, description, and at least one need.' });
      return;
    }
    if (isDuplicateStrategy(inventory.filter((item) => item.id !== entry.id), title, needSlugs)
      && !window.confirm('You already saved a strategy with this title for one of the selected needs. Save these changes anyway?')) {
      setFeedback({ kind: 'warning', message: 'Skipped saving duplicate strategy changes.' });
      return;
    }
    const primaryNeed = needsBySlug.get(needSlugs[0] ?? '');
    const updated = inventory.map((item) => item.id === entry.id ? updateInventoryEntry(item, {
      title,
      description,
      needSlugs,
      needTitle: primaryNeed?.title ?? item.need,
      firstName: editDraft?.firstName,
      location: editDraft?.location,
      visibility: item.personal ? editDraft?.visibility ?? item.visibility : item.visibility,
    }) : item);
    commit(updated, `Updated “${title}”.`);
    workflowDraftRef.current = { ...workflowDraftRef.current, edit: null };
    setEditDraft(null);
    if (!session || !entry.personal) return;
    try {
      const result = await saveCurrentBrowserToProfile();
      setFeedback({
        kind: 'success',
        message: `Updated “${title}” on this device and your profile.${result.strategiesSynced ? '' : ' Shared strategy sync needs another try.'}`,
      });
    } catch {
      setFeedback({ kind: 'warning', message: `Updated “${title}” on this device, but profile sync did not finish.` });
    }
  };

  const shareOneWithNat = (entry: InventoryStrategy) => {
    if (!entry.personal) return;
    const result = downloadStrategyForNat(entry);
    if (!result.downloaded) {
      setFeedback({ kind: 'error', message: 'That strategy could not be exported.' });
      return;
    }
    setShareEmailReadyFor(entry.id);
    setFeedback({
      kind: 'success',
      message: `Exported “${entry.title}”. Attach the downloaded file to an email to ${PERSONAL_STRATEGIES_EMAIL_ADDRESS}.`,
    });
  };

  const removeEntry = async (entry: InventoryStrategy) => {
    if (!window.confirm(`Remove “${entry.title}” from this device?`)) return;
    commit(inventory.filter((item) => item.id !== entry.id), `Removed “${entry.title}”.`);
    if (editDraft?.id === entry.id) {
      workflowDraftRef.current = { ...workflowDraftRef.current, edit: null };
      setEditDraft(null);
    }
    setShareEmailReadyFor((current) => current === entry.id ? null : current);
    if (!session || !entry.personal) return;
    try {
      const result = await saveCurrentBrowserToProfile();
      setFeedback({
        kind: 'success',
        message: `Removed “${entry.title}” from this device and your profile.${result.strategiesSynced ? '' : ' Shared strategy sync needs another try.'}`,
      });
    } catch {
      setFeedback({ kind: 'warning', message: `Removed “${entry.title}” from this device, but profile sync did not finish.` });
    }
  };

  return createPortal(
    <ModalBackdrop variant="fullscreen" onDismiss={onClose}>
      <StorageCase dialogRef={dialogRef} header={
        <header className={styles.header}>
          <div className={styles.headingTitle}>
            <SatchelMark count={inventory.length} className={styles.headingMark} />
            <PageHeading id="satchel-title">Strategy inventory</PageHeading>
          </div>
          <div className={styles.caseActions}>
            <Action material="key" size="icon" aria-label="Open customizer" aria-haspopup="dialog" onClick={event => {
              event.currentTarget.focus({ preventScroll: true });
              onCustomize();
            }}><LineIcon name="settings" /></Action>
            <CloseAction aria-label="Close strategy inventory" data-dialog-initial-focus onClick={onClose} />
          </div>
        </header>
      }>
        <div data-case-contents="" className={styles.page}>
          <Action type="button" className={styles.addAction} intent="primary" onClick={() => openAddForm()}>
            <LineIcon name="add" /> Add strategy
          </Action>
          {feedback ? <Notice className={styles.feedback} tone={feedback.kind} role="status">{feedback.message}</Notice> : null}

          <Surface as="section" className={styles.overview} material="collection" aria-label="Strategy inventory views">
            <div className={styles.viewSwitch} role="tablist" aria-label="Inventory view">
              <Action
                id="inventory-view-needs"
                type="button"
                role="tab"
                aria-selected={view === 'needs'}
                aria-controls="inventory-needs-panel"
                onClick={() => {
                  setExpandedNeed(null);
                  setView('needs');
                }}
              >Needs</Action>
              <Action
                id="inventory-view-strategies"
                type="button"
                role="tab"
                aria-selected={view === 'strategies'}
                aria-controls="inventory-strategies-panel"
                onClick={() => {
                  setExpandedNeed(null);
                  setStrategyNeedFilter(null);
                  setView('strategies');
                }}
              >Strategies{inventory.length ? <Readout variant="compact">{inventory.length}</Readout> : null}</Action>
            </div>

            {view === 'needs' ? (
              <Surface as="section" id="inventory-needs-panel" className={styles.viewPanel} material="collection" role="tabpanel" aria-labelledby="inventory-view-needs">
                <header className={styles.panelHeader}>
                  <div><SectionHeading>Needs</SectionHeading><PrintedNote>Each pocket holds the strategies you’ve saved for that need.</PrintedNote></div>
                  <PrintedNote size="caption" className={styles.countStatus}>{supportedCount} supported · {inventoryNeeds.length - supportedCount} without strategies</PrintedNote>
                </header>
                <SearchField className={styles.search} label="Find a need" placeholder="Find a need" value={needSearch}
                  onChange={event => { setNeedSearch(event.target.value); setExpandedNeed(null); }} />
                <div className={styles.filters} role="group" aria-label="Filter needs">
                  {([['all', 'All'], ['missing', 'Needs care'], ['covered', 'Supported']] as const).map(([value, label]) => (
                    <Action
                      key={value}
                      type="button"
                      data-filter={value}
                      selectionTone={value === 'missing' ? 'action' : value === 'covered' ? 'positive' : 'selection'}
                      aria-pressed={coverageFilter === value}
                      onClick={() => {
                        setExpandedNeed(null);
                        setCoverageFilter(value);
                      }}
                    >{label}</Action>
                  ))}
                </div>
                {!visibleCoverage.length && <EmptyState>
                  {query ? 'No needs match this search and filter.' : coverageFilter === 'covered' ? 'No needs have saved strategies yet.' : 'Every need has a saved strategy.'}
                </EmptyState>}
                <ul className={popoverStyles.coverageList} aria-label="Need pockets">
                  {visibleCoverage.map(({ need, matching }) => {
                    const expanded = expandedNeed === need.slug;
                    const popoverId = `inventory-need-popover-${need.slug}`;
                    return (
                      <li key={need.slug} ref={expanded ? openNeedRef : undefined}
                        className={popoverStyles.needRow} data-popover-open={expanded || undefined}>
                        <StoragePocket
                          id={`inventory-need-${need.slug}`}
                          need={need} count={matching.length} firstTitle={matching[0]?.title}
                          aria-expanded={expanded}
                          aria-controls={expanded ? popoverId : undefined}
                          aria-label={`${need.title}, ${matching.length ? `${matching.length} saved ${matching.length === 1 ? 'strategy' : 'strategies'}` : 'no saved strategies'}. ${expanded ? 'Close' : 'Open'} strategies.`}
                          onClick={() => setExpandedNeed(expanded ? null : need.slug)}
                        />
                        {expanded ? (
                          <DisclosurePanel id={popoverId} className={`${styles.needDetail} ${popoverStyles.popover}`} role="region" aria-label={`${need.title} strategies`}>
                            <div className={popoverStyles.popoverHeader}>
                              <ActionLink className={popoverStyles.needLink} to={`/needs/${need.slug}`} onClick={() => setExpandedNeed(null)}>
                                <CommandCopy title={need.title} description="Close bag and open need details" />
                              </ActionLink>
                              <Action type="button" material="key" size="icon" aria-label={`Close ${need.title} strategies`} onClick={closePocket}>
                                <LineIcon name="close" />
                              </Action>
                            </div>
                            {matching.length ? (
                              <>
                                <div className={popoverStyles.strategyShortcuts}>
                                  {matching.map((item) => (
                                    <StrategyCard key={item.id}>
                                      <Action material="command"
                                        aria-label={`Open ${item.title} in Strategies`}
                                        aria-describedby={item.description ? `${popoverId}-${item.id}` : undefined}
                                        onClick={() => openStrategiesForNeed(need.slug, item.id)}
                                      >
                                        <StrategyCardTitle as="span">{item.title}</StrategyCardTitle>
                                        {item.description && <PrintedNote as="span" id={`${popoverId}-${item.id}`}>{item.description}</PrintedNote>}
                                      </Action>
                                    </StrategyCard>
                                  ))}
                                </div>
                                <Action type="button" className={popoverStyles.viewStrategies} material="text" onClick={() => openStrategiesForNeed(need.slug)}>
                                  View all {matching.length} in Strategies
                                </Action>
                              </>
                            ) : (
                              <PrintedNote>Add something that reliably helps you care for {need.title.toLocaleLowerCase()}.</PrintedNote>
                            )}
                            <Action type="button" className={styles.detailAdd} intent="primary" onClick={() => openAddForm(need.slug)}>Add a strategy</Action>
                          </DisclosurePanel>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              </Surface>
            ) : (
              <Surface as="section" id="inventory-strategies-panel" className={styles.viewPanel} material="collection" role="tabpanel" aria-labelledby="inventory-view-strategies">
                <header className={styles.panelHeader}>
                  <div><SectionHeading>My strategies</SectionHeading><PrintedNote>Everything you have saved, regardless of which needs it supports.</PrintedNote></div>
                  <PrintedNote size="caption" className={styles.countStatus}>{selectedStrategyNeed || strategySearch.trim() ? `${visibleStrategies.length} of ${inventory.length} saved` : `${inventory.length} saved`}</PrintedNote>
                </header>
                <SearchField className={styles.search} label="Search saved strategies" placeholder="Search your strategies" value={strategySearch} onChange={(event) => setStrategySearch(event.target.value)} />
                {selectedStrategyNeed ? (
                  <Surface className={popoverStyles.strategyContext} material="paper">
                    <span>Showing strategies for <strong>{selectedStrategyNeed.title}</strong></span>
                    <Action type="button" onClick={() => setStrategyNeedFilter(null)}>Show all</Action>
                  </Surface>
                ) : null}
                <div className={styles.savedList} id="strategies-list">
                  {!inventory.length ? <EmptyState>Nothing saved yet. Add a personal strategy or save one from a need page.</EmptyState> : null}
                  {inventory.length > 0 && !visibleStrategies.length ? (
                    <EmptyState>
                      {selectedStrategyNeed
                        ? strategySearch.trim()
                          ? `No ${selectedStrategyNeed.title} strategies match “${strategySearch}”.`
                          : `No strategies are saved for ${selectedStrategyNeed.title}.`
                        : `No strategies match “${strategySearch}”.`}
                    </EmptyState>
                  ) : null}
                  {visibleStrategies.map((entry) => (
                    <StrategyCard
                      key={entry.id}
                      id={`inventory-strategy-${entry.id}`}
                      tabIndex={-1}
                      className={styles.savedCard}
                      data-editing={editDraft?.id === entry.id || undefined}
                    >
                      {editDraft?.id === entry.id ? (
                        <form className={styles.editForm} onSubmit={(event) => void updateEntry(event, entry)}>
                          <label className={strategyFormStyles.formField}><FieldCaption>Strategy name</FieldCaption><Field material="writing" value={editDraft.title} onChange={(event) => setEditDraft({ ...editDraft, title: event.target.value })} required /></label>
                          <label className={strategyFormStyles.formField}><FieldCaption>Description</FieldCaption><WritingField value={editDraft.description} onChange={(event) => setEditDraft({ ...editDraft, description: event.target.value })} rows={4} required /></label>
                          <div className={`${strategyFormStyles.formField} ${strategyFormStyles.needsFormField}`}>
                            <FieldCaption id={`inventory-edit-needs-${entry.id}`}>Needs</FieldCaption>
                            <span className={strategyFormStyles.inputCard}>
                              <NeedCatalogPicker labelId={`inventory-edit-needs-${entry.id}`} selectedNeeds={editDraft.selectedNeeds} onChange={(selectedNeeds) => setEditDraft({ ...editDraft, selectedNeeds })} />
                            </span>
                          </div>
                          <div className={`${strategyFormStyles.formRow} ${styles.editFormRow}`}>
                            <label className={strategyFormStyles.formField}><FieldCaption>First name (optional)</FieldCaption><Field material="writing" value={editDraft.firstName} onChange={(event) => setEditDraft({ ...editDraft, firstName: event.target.value })} /></label>
                            <label className={strategyFormStyles.formField}><FieldCaption>Location (optional)</FieldCaption><Field material="writing" value={editDraft.location} onChange={(event) => setEditDraft({ ...editDraft, location: event.target.value })} /></label>
                          </div>
                          {entry.personal ? (
                            <StrategySharingFields
                              signedIn={Boolean(session)}
                              initialVisibility={editDraft.visibility}
                              showUtilityActions={false}
                              onVisibilityChange={(visibility) => setEditDraft({ ...editDraft, visibility })}
                            />
                          ) : null}
                          <div className={styles.editActions}><Action type="submit" intent="primary">Save changes</Action><Action onClick={() => setEditDraft(null)}>Cancel</Action></div>
                        </form>
                      ) : (
                        <>
                          <div className={styles.cardHeading}>
                            <StrategyCardTitle>{entry.title}</StrategyCardTitle>
                            <Disclosure className={styles.cardMenu}>
                              <DisclosureTrigger variant="icon" aria-label={`More actions for ${entry.title}`}><span aria-hidden="true">•••</span></DisclosureTrigger>
                              <DisclosurePanel className={styles.cardMenuPanel}>
                                {entry.personal ? (
                                  <>
                                    <Action material="command" onClick={() => shareOneWithNat(entry)}>Share this strategy with Nat…</Action>
                                    {shareEmailReadyFor === entry.id ? <ActionAnchor material="command" href={personalStrategiesEmailHref()}>Start email to Nat</ActionAnchor> : null}
                                  </>
                                ) : null}
                                <Action material="command" onClick={() => setEditDraft(editDraftForEntry(entry))}>Edit</Action>
                                <Action material="command" intent="attention" onClick={() => void removeEntry(entry)}>Remove</Action>
                              </DisclosurePanel>
                            </Disclosure>
                          </div>
                          <PrintedNote size="body">{entry.description}</PrintedNote>
                          <div className={styles.tags}>{entry.needSlugs.map(slug => {
                            const need = needsBySlug.get(slug);
                            return need
                              ? <Action key={slug} material="word" aria-label={`Open ${need.title} pocket`} onClick={() => openPocketForCard(slug)}>{need.title}</Action>
                              : <PrintedNote key={slug} as="span" size="caption">{slug}</PrintedNote>;
                          })}</div>
                          <div className={styles.cardMeta}>
                            <PrintedNote as="small" size="caption">{entry.personal ? 'Personal strategy' : 'Saved strategy'} · Stored on this device</PrintedNote>
                            {entry.personal ? (
                              <VisibilityMark visibility={entry.visibility==='public'?'public':entry.visibility==='followers'?'followers':'private'} variant="label" />
                            ) : null}
                          </div>
                        </>
                      )}
                    </StrategyCard>
                  ))}
                </div>
              </Surface>
            )}
          </Surface>

          <Disclosure stock="paper" ref={addFormShellRef} className={styles.formShell} id="inventory-form-shell">
            <DisclosureTrigger variant="row">Add a personal strategy</DisclosureTrigger>
            <div className={styles.formBody}>
              <StrategyForm
                id="inventory-form"
                titleInputId="inventory-title"
                needsLabelId="inventory-needs-label"
                draft={addDraft}
                signedIn={Boolean(session)}
                onDraftChange={setAddDraft}
                onSubmit={handleAdd}
              />
              <PrintedNote size="caption" className={styles.formNote}>Backup, restore, and account sync are in Menu → Account &amp; data.</PrintedNote>
            </div>
          </Disclosure>
        </div>
      </StorageCase>
      <SatchelPickup origin={origin} count={inventory.length} />
      {editor}
    </ModalBackdrop>, document.body,
  );
}
