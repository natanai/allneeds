import { useInventory } from './useInventory';
import { PrintedNote, PageHeading, StrategyCard, StrategyCardTitle, StrategyDeck, StrategyDeckCard, StrategyDeckToolbar, SaveControl, ReferenceLink, Action, ActionLink, ActionAnchor, Field, SearchField, WritingField, Surface, Notice, EmptyState, DisclosureTrigger, Disclosure, VisibilityMark, DisclosurePanel, FieldCaption, LineIcon, RadioChoice } from '../../ui';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ModalBackdrop } from '../../ui/ModalBackdrop';
import { useDialogFocus } from '../../app/useDialogFocus';
import { useSearchParams } from 'react-router';

import { NeedCatalogPicker } from '../../components/forms/NeedCatalogPicker';
import { needs, needsBySlug, strategiesBySlug } from '../../data/catalog';
import { readInventoryDraft, writeInventoryDraft } from '../../persistence/workflowDrafts';
import type { InventoryDraft } from '../../persistence/workflowDrafts';
import { useWorkflowDraftPersistence } from '../../persistence/useWorkflowDraftPersistence';
import { REQUEST_ACCOUNT_MENU_EVENT, useBlueskySession } from '../account/blueskyAccount';
import { PROFILE_BACKUP_STATUS_CHANGED_EVENT, readProfileBackupView } from '../account/profileBackupStatus';
import {
  createPersonalInventoryEntry,
  isDuplicateStrategy,
  updateInventoryEntry,
  addInventoryStrategy,
  removeInventoryStrategies,
  writeInventory,
} from './inventoryRepository';
import type { InventoryStrategy } from './inventoryRepository';
import { StorageCase, StoragePocket, StorageFolderTab } from '../../components/materials/StorageCase';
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

type InventoryPageProps = {
  onClose: () => void;
  onCustomize: () => void;
  editor: ReactNode;
};
const coverageFilters = [['all', 'All folders'], ['covered', 'With strategies'], ['missing', 'Empty folders']] as const;

export function InventoryPage({ onClose, onCustomize, editor }: InventoryPageProps) {
  const session = useBlueskySession();
  const inventory = useInventory();
  const [backupPending, setBackupPending] = useState(false);
  useEffect(() => {
    const did = session?.did;
    if (!did) { setBackupPending(false); return; }
    const refresh = () => {
      try { setBackupPending(readProfileBackupView(did).pending.inventory); }
      catch { setBackupPending(true); }
    };
    refresh();
    window.addEventListener(PROFILE_BACKUP_STATUS_CHANGED_EVENT, refresh);
    return () => window.removeEventListener(PROFILE_BACKUP_STATUS_CHANGED_EVENT, refresh);
  }, [session?.did, inventory]);
  const [searchParams] = useSearchParams();
  const requestedEditId = searchParams.get('edit')?.trim() ?? '';
  const [initialDraft] = useState(() => readInventoryDraft() ?? emptyInventoryDraft());
  const [optionsOpen, setOptionsOpen] = useState(false);
  const optionsRef = useRef<HTMLDivElement>(null);
  const optionsButton = useRef<HTMLButtonElement>(null);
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
  const paperTabRef = useRef<HTMLButtonElement>(null);
  const [addFormOpen, setAddFormOpen] = useState(false);
  const [presentPaper, setPresentPaper] = useState(false);
  const [addVisibility, setAddVisibility] = useState<InventoryStrategy['visibility']>('private');
  const filingWheel = useRef<HTMLInputElement>(null);
  const folderDeck = useRef<HTMLUListElement>(null);
  const folderReturn = useRef<{ slug: string; top: number } | null>(null);
  const folderCloseButton = useRef<HTMLButtonElement>(null);
  const swipeStart = useRef<{ x: number; y: number; pointer: number } | null>(null);
  const suppressCloseClick = useRef(false);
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
  const currentFolder = coverage.find(({ need }) => need.slug === expandedNeed);
  const [withdrawn, setWithdrawn] = useState<{ entry: InventoryStrategy; needSlug: string; index: number } | null>(null);
  const withdrawTimer = useRef<number | null>(null);
  useEffect(() => () => { if (withdrawTimer.current !== null) window.clearTimeout(withdrawTimer.current); }, []);
  const filedEntries = currentFolder ? [...currentFolder.matching] : [];
  if (currentFolder && withdrawn?.needSlug === currentFolder.need.slug
      && !filedEntries.some(entry => entry.id === withdrawn.entry.id)) {
    filedEntries.splice(Math.max(0, withdrawn.index), 0, withdrawn.entry);
  }
  const filledFolderCount = coverage.filter(({ matching }) => matching.length > 0).length;
  const folderCounts: Record<CoverageFilter, number> = {
    all: coverage.length, covered: filledFolderCount, missing: coverage.length - filledFolderCount,
  };
  const filterActive = view === 'needs' ? coverageFilter !== 'all' : Boolean(strategyNeedFilter);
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

  function startCloseSwipe(event: ReactPointerEvent<HTMLButtonElement>) {
    suppressCloseClick.current = false;
    if (!event.isPrimary || event.pointerType === 'mouse') return;
    swipeStart.current = { x: event.clientX, y: event.clientY, pointer: event.pointerId };
    // Safari may release a pointer before capture is established.
    try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* capture is best effort */ }
  }

  function finishCloseSwipe(event: ReactPointerEvent<HTMLButtonElement>, close: () => void = onClose) {
    const start = swipeStart.current;
    swipeStart.current = null;
    if (!start || start.pointer !== event.pointerId) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    suppressCloseClick.current = Math.hypot(dx, dy) > 12;
    if (dy >= 65 && dy > Math.abs(dx) * 1.25) close();
  }

  // Native scrolling owns the folder stack. The uncontrolled native range is
  // merely an absolute-position handle: no inventory renders during motion.
  useLayoutEffect(() => {
    if (view !== 'needs') return;
    folderDeck.current?.scrollTo({ top: 0, behavior: 'instant' });
  }, [query, coverageFilter, view]);

  useLayoutEffect(() => {
    const deck = folderDeck.current;
    const wheel = filingWheel.current;
    if (!deck || !wheel || view !== 'needs' || addFormOpen || currentFolder) return;
    let maxScroll = Math.max(0, deck.scrollHeight - deck.clientHeight);
    let frame = 0;
    let pending: number | null = null;
    let pointer: number | null = null;
    const describe = (position: number) => {
      wheel.setAttribute('aria-valuetext', position === 0 ? 'Start of folders' : position === 1000
        ? 'End of folders' : `${Math.round(position / 10)} percent through folders`);
    };
    const sync = () => {
      if (pointer !== null || pending !== null) return;
      const position = maxScroll > 0 ? Math.max(0, Math.min(1000, Math.round(deck.scrollTop / maxScroll * 1000))) : 0;
      if (wheel.value !== String(position)) wheel.value = String(position);
      describe(position);
    };
    const flush = () => {
      frame = 0;
      if (pending !== null) {
        const position = pending;
        pending = null;
        // Do not read back or rewrite the thumb while the user owns it.
        deck.scrollTop = maxScroll * position / 1000;
        if (pointer === null) schedule();
        return;
      }
      sync();
    };
    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(flush);
    }
    const input = () => {
      pending = Number(wheel.value);
      describe(pending);
      schedule();
    };
    const pointerDown = (event: PointerEvent) => {
      if (event.isPrimary) pointer = event.pointerId;
    };
    const pointerEnd = (event: PointerEvent) => {
      if (pointer !== event.pointerId) return;
      pointer = null;
      schedule();
    };
    const keyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      wheel.value = String(Math.max(0, Math.min(1000, Number(wheel.value) + (event.key === 'ArrowDown' ? 15 : -15))));
      input();
    };
    const measure = () => {
      maxScroll = Math.max(0, deck.scrollHeight - deck.clientHeight);
      schedule();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(deck);
    // Changes in folder content can alter scrollHeight without changing the
    // viewport box. Re-measure only when the actual folder boxes resize.
    for (const row of deck.children) observer.observe(row);
    deck.addEventListener('scroll', schedule, { passive: true });
    wheel.addEventListener('input', input);
    wheel.addEventListener('keydown', keyDown);
    wheel.addEventListener('pointerdown', pointerDown);
    window.addEventListener('pointerup', pointerEnd);
    window.addEventListener('pointercancel', pointerEnd);
    sync();
    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(frame);
      deck.removeEventListener('scroll', schedule);
      wheel.removeEventListener('input', input);
      wheel.removeEventListener('keydown', keyDown);
      wheel.removeEventListener('pointerdown', pointerDown);
      window.removeEventListener('pointerup', pointerEnd);
      window.removeEventListener('pointercancel', pointerEnd);
    };
  }, [view, addFormOpen, query, coverageFilter, coverage, expandedNeed]);

  const closePocket = useCallback(() => {
    if (!folderReturn.current && expandedNeed) folderReturn.current = { slug: expandedNeed, top: 0 };
    setPresentPaper(false);
    setAddFormOpen(false);
    setExpandedNeed(null);
  }, [expandedNeed]);

  function selectPocket(slug: string, offerWriting = false) {
    folderReturn.current = { slug, top: folderDeck.current?.scrollTop ?? 0 };
    setExpandedNeed(slug);
    // Only an intentional visit offers a blank paper. Dismissing it or
    // withdrawing the last card must not trigger another automatic opening.
    if (offerWriting && coverage.some(folder => folder.need.slug === slug && !folder.matching.length)) {
      openAddForm(slug, true);
    }
  }

  function closeOptions() {
    setOptionsOpen(false);
    optionsButton.current?.focus({ preventScroll: true });
  }

  function selectView(next: InventoryView) {
    setExpandedNeed(null);
    setView(next);
    if (next === 'strategies') setStrategyNeedFilter(null);
  }

  function selectCoverage(next: CoverageFilter) {
    setExpandedNeed(null);
    setCoverageFilter(next);
  }

  const dialogRef = useDialogFocus<HTMLElement>({ open: true, restoreFocus: false, onClose: () => {
    const picker = dialogRef.current?.querySelector<HTMLButtonElement>('[aria-haspopup="dialog"][aria-expanded="true"]');
    if (picker) { picker.click(); picker.focus({ preventScroll: true }); }
    else if (optionsOpen) closeOptions();
    else if (addFormOpen) putPaperBack();
    else if (expandedNeed) closePocket();
    else onClose();
  } });

  useEffect(() => {
    if (!optionsOpen || editor) return;
    function dismissOutside(event: PointerEvent) {
      if (event.target instanceof Node && !optionsRef.current?.contains(event.target)) setOptionsOpen(false);
    }
    document.addEventListener('pointerdown', dismissOutside);
    return () => document.removeEventListener('pointerdown', dismissOutside);
  }, [optionsOpen, editor]);

  // The folder is a distinct workspace, not a popover. Restore the exact
  // browsing position when putting it back, including keyboard focus.
  useLayoutEffect(() => {
    if (view !== 'needs' || addFormOpen) return;
    if (currentFolder) {
      folderCloseButton.current?.focus({ preventScroll: true });
    } else if (folderReturn.current) {
      const { slug, top } = folderReturn.current;
      folderReturn.current = null;
      const deck = folderDeck.current;
      if (deck) deck.scrollTop = top;
      const button = document.getElementById(`inventory-need-${slug}`);
      button?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
      button?.focus({ preventScroll: true });
    }
  }, [expandedNeed, view, addFormOpen, Boolean(currentFolder)]);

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
      target?.scrollIntoView({ behavior: 'instant', block: 'start' });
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
      target?.scrollIntoView({ behavior: 'instant', block: 'nearest' });
      if (entryId) target?.focus({ preventScroll: true });
    });
  };

  const openPocketForCard = (needSlug: string) => {
    setNeedSearch('');
    setCoverageFilter('all');
    selectPocket(needSlug);
    setView('needs');
  };

  function openAddForm(needSlug?: string, automatically = false) {
    if (needSlug) setAddDraft(current => {
      // An unused paper follows the folder. Keep meaningful writing and
      // deliberately selected multiple needs intact when revisiting a draft.
      const hasWriting = [current.title, current.description, current.firstName, current.location].some(value => value.trim());
      if (!current.selectedNeeds.length || (!hasWriting && current.selectedNeeds.length === 1)) {
        return { ...current, selectedNeeds: [needSlug] };
      }
      return current;
    });
    setPresentPaper(automatically);
    setAddFormOpen(true);
    window.requestAnimationFrame(() => {
      if (automatically) {
        // Present the paper without activating the iOS keyboard.
        paperTabRef.current?.focus({ preventScroll: true });
      } else {
        const paper = document.getElementById('inventory-form');
        const folderBody = paper?.closest<HTMLElement>('[data-open-folder-body]');
        if (folderBody) folderBody.scrollTop = 0;
        else paper?.scrollIntoView({ behavior: 'instant', block: 'start' });
        document.getElementById('inventory-title')?.focus({ preventScroll: true });
      }
    });
  }

  function putPaperBack() {
    setPresentPaper(false);
    setAddFormOpen(false);
    paperTabRef.current?.focus({ preventScroll: true });
  }

  const handleAdd = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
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
    try { addInventoryStrategy(entry); }
    catch { setFeedback({ kind: 'error', message: 'Could not add this strategy. Browser storage is unavailable or full.' }); return; }
    setFeedback({ kind: 'success', message: `Added “${title}” to your bag.` });
    const emptyAdd = { ...EMPTY_ADD_DRAFT, selectedNeeds: [] };
    workflowDraftRef.current = { ...workflowDraftRef.current, add: emptyAdd };
    setAddDraft(emptyAdd);
    setAddVisibility('private');
    setPresentPaper(false);
    setAddFormOpen(false);
    setStrategyNeedFilter(null);
    if (primaryNeed) openPocketForCard(primaryNeed.slug);
    else setView('strategies');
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

  function withdrawCard(entry: InventoryStrategy, needSlug: string) {
    if (entry.personal && !window.confirm(`Remove your original strategy “${entry.title}” from your bag?`)) return;
    try { removeInventoryStrategies([entry.id]); }
    catch { setFeedback({ kind:'error', message:'Could not remove this strategy. Browser storage is unavailable.' }); return; }
    setFeedback(null);
    if (withdrawTimer.current !== null) window.clearTimeout(withdrawTimer.current);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setWithdrawn({ entry, needSlug, index: currentFolder?.matching.findIndex(item => item.id === entry.id) ?? 0 });
      withdrawTimer.current = window.setTimeout(() => { setWithdrawn(null); withdrawTimer.current = null; }, 260);
    } else setWithdrawn(null);
  }

  const removeEntry = async (entry: InventoryStrategy) => {
    if (!window.confirm(`Remove “${entry.title}” from your bag?`)) return;
    commit(inventory.filter((item) => item.id !== entry.id), `Removed “${entry.title}”.`);
    if (editDraft?.id === entry.id) {
      workflowDraftRef.current = { ...workflowDraftRef.current, edit: null };
      setEditDraft(null);
    }
    setShareEmailReadyFor((current) => current === entry.id ? null : current);

  };

  const writingPaper = (
    <div className={styles.formShell} id="inventory-form-shell" data-present-paper={presentPaper || undefined} hidden={!addFormOpen}>
      <div className={styles.formBody}>
        <StrategyForm
          id="inventory-form"
          fit
          titleInputId="inventory-title"
          needsLabelId="inventory-needs-label"
          draft={addDraft}
          signedIn={Boolean(session)}
          initialVisibility={addVisibility ?? 'private'}
          onVisibilityChange={setAddVisibility}
          onDraftChange={setAddDraft}
          onSubmit={handleAdd}
        />
      </div>
    </div>
  );

  return createPortal(
    <ModalBackdrop variant="fullscreen" className={styles.satchelBackdrop} onDismiss={onClose}>
      <StorageCase dialogRef={dialogRef} header={
        <header className={styles.header}>
          <Action material="text" className={styles.closeFlap} aria-label="Close strategy inventory"
            data-satchel-swipe-handle
            onPointerDown={startCloseSwipe} onPointerUp={event => finishCloseSwipe(event)}
            onPointerCancel={() => { swipeStart.current = null; suppressCloseClick.current = true; }}
            onClick={event => { if (event.detail === 0 || !suppressCloseClick.current) onClose(); suppressCloseClick.current = false; }}>
            <span className={styles.flapGrip} aria-hidden="true" />
            <LineIcon name="down" className={styles.closeGlyph} />
            <span className={styles.desktopClose}>Close bag</span>
          </Action>
          <PageHeading id="satchel-title" tabIndex={-1} data-dialog-initial-focus className={styles.bagTitle}>Strategy inventory</PageHeading>
        </header>
      } pocket={
        <Action ref={paperTabRef} material="command" className={styles.paperTab} aria-label={addFormOpen ? "Close editor" : "Add strategy"} aria-controls="inventory-form-shell" aria-expanded={addFormOpen}
          onPointerDown={event => { if (addFormOpen) startCloseSwipe(event); else suppressCloseClick.current = false; }}
          onPointerUp={addFormOpen ? event => finishCloseSwipe(event, putPaperBack) : undefined}
          onPointerCancel={() => { swipeStart.current = null; suppressCloseClick.current = true; }}
          onClick={event => {
            if (event.detail !== 0 && suppressCloseClick.current) { suppressCloseClick.current = false; return; }
            suppressCloseClick.current = false;
            if (addFormOpen) putPaperBack(); else openAddForm(currentFolder?.need.slug);
          }}>
          <span className={styles.paperWriting}><LineIcon name={addFormOpen ? 'down' : 'edit'} /> {addFormOpen ? 'Close editor' : 'Add a strategy'}</span>
        </Action>
      }>
        <div data-case-contents="" className={styles.page} data-browsing={view === 'needs' && (!addFormOpen || Boolean(currentFolder)) || undefined} data-composing={addFormOpen || undefined} data-open-folder={view === 'needs' && Boolean(currentFolder) || undefined}>
          {!addFormOpen && !currentFolder && (!session || backupPending && inventory.length > 0) && <div className={styles.backupNote}>
            <PrintedNote as="span" size="caption">{session ? 'Bag backup pending.' : 'Saved in this browser.'}</PrintedNote>
            <Action material="text" onClick={() => { window.dispatchEvent(new Event(REQUEST_ACCOUNT_MENU_EVENT)); onClose(); }}>
              {session ? 'Account & data' : 'Sign in to back up your bag'}
            </Action>
          </div>}
          <div className={styles.tools}>
            {view === 'needs'
              ? <SearchField className={styles.search} label="Find a need" placeholder="Find a need" value={needSearch}
                onChange={event => { setNeedSearch(event.target.value); setExpandedNeed(null); }} />
              : <SearchField className={styles.search} label="Search saved strategies" placeholder="Find a strategy" value={strategySearch}
                onChange={event => setStrategySearch(event.target.value)} />}
            <div className={styles.optionsAnchor} ref={optionsRef}>
              <Action ref={optionsButton} material="key" size="icon" className={styles.optionsButton} aria-label="Inventory options" title={filterActive ? "Inventory options (filter active)" : "Inventory options"}
                data-filter-active={filterActive || undefined} aria-description={filterActive ? "Filter active" : undefined}
                aria-expanded={optionsOpen} aria-controls="inventory-options"
                onClick={() => { setExpandedNeed(null); setOptionsOpen(!optionsOpen); }}>
                <LineIcon name="filter" />
              </Action>
              <DisclosurePanel id="inventory-options" role="group" aria-label="Inventory options" hidden={!optionsOpen} className={styles.optionsPanel}>
                <div className={styles.optionGroup} role="radiogroup" aria-labelledby="inventory-view-label">
                  <FieldCaption id="inventory-view-label">View</FieldCaption>
                  <RadioChoice id="inventory-view-needs" name="inventory-view" value="needs" variant="row" label="By need"
                    leading={<LineIcon name="folder" />} checked={view === 'needs'}
                    onChange={() => selectView('needs')}
                    onClick={event => { if (event.detail > 0) { selectView('needs'); closeOptions(); } }} />
                  <RadioChoice id="inventory-view-strategies" name="inventory-view" value="strategies" variant="row" label="All strategies"
                    leading={<LineIcon name="stack" />} count={inventory.length} checked={view === 'strategies'}
                    onChange={() => selectView('strategies')}
                    onClick={event => { if (event.detail > 0) { selectView('strategies'); closeOptions(); } }} />
                </div>
                {view === 'needs' && (
                  <div className={styles.optionGroup} role="radiogroup" aria-labelledby="inventory-filter-label">
                    <FieldCaption id="inventory-filter-label">Show folders</FieldCaption>
                    {coverageFilters.map(([value, label]) => (
                      <RadioChoice key={value} name="inventory-coverage" value={value} variant="row" label={label}
                        data-filter={value} count={folderCounts[value]} checked={coverageFilter === value}
                        onChange={() => selectCoverage(value)}
                        onClick={event => { if (event.detail > 0) { selectCoverage(value); closeOptions(); } }} />
                    ))}
                  </div>
                )}
                <Action material="command" className={styles.customizeOption} aria-label="Open customizer" aria-haspopup="dialog" onClick={event => {
                  event.currentTarget.focus({ preventScroll: true });
                  onCustomize();
                }}><LineIcon name="settings" /> <span>Customize</span> <LineIcon name="forward" /></Action>
              </DisclosurePanel>
            </div>
          </div>
          {feedback && <Notice tone={feedback.kind} role="status">{feedback.message}</Notice>}
          <Surface as="section" className={styles.overview} material="collection" aria-label="Strategy inventory views">
            {view === 'needs' ? (
              <Surface as="section" id="inventory-needs-panel" className={styles.viewPanel} data-folder-open={Boolean(currentFolder) || undefined} material="collection" role="region" aria-label="Needs">
                {!currentFolder && coverageFilter !== 'all' && <Action material="text" className={styles.activeFilter}
                  aria-label="Clear need filter" onClick={() => setCoverageFilter('all')}>
                  {coverageFilters.find(([value]) => value === coverageFilter)?.[1]} <LineIcon name="close" />
                </Action>}
                {!currentFolder && !visibleCoverage.length && <EmptyState>
                  {query ? 'No needs match this search and filter.' : coverageFilter === 'covered' ? 'No folders with strategies.' : 'No empty folders.'}
                </EmptyState>}
                <div className={styles.folderCompartment} hidden={Boolean(currentFolder)} data-filing-wheel={visibleCoverage.length > 1 || undefined}>
                <ul id="inventory-folder-deck" ref={folderDeck} className={popoverStyles.coverageList} aria-label="Need folders"
                  data-folder-deck="">
                  {visibleCoverage.map(({ need, matching }) => {
                    const expanded = expandedNeed === need.slug;
                    const popoverId = `inventory-need-popover-${need.slug}`;
                    return (
                      <li key={need.slug}
                        className={popoverStyles.needRow} data-popover-open={expanded || undefined}>
                        <StoragePocket
                          id={`inventory-need-${need.slug}`}
                          need={need} count={matching.length} firstTitle={matching[0]?.title}
                          aria-expanded={expanded}
                          aria-controls={expanded ? popoverId : undefined}
                          aria-label={`${need.title}, ${matching.length ? `${matching.length} saved ${matching.length === 1 ? 'strategy' : 'strategies'}` : 'no saved strategies'}. ${expanded ? 'Close' : 'Open'} strategies.`}
                          onClick={() => selectPocket(need.slug, true)}
                        />

                      </li>
                    );
                  })}
                </ul>
                {visibleCoverage.length > 1 && <div className={styles.filingRail}>
                  <Field ref={filingWheel} type="range" className={styles.filingWheel} min={0} max={1000} step={1}
                    defaultValue={0}
                    aria-label="Rummage through folders" aria-orientation="vertical" aria-controls="inventory-folder-deck" />
                </div>}
                </div>
                {currentFolder && <DisclosurePanel id={`inventory-need-popover-${currentFolder.need.slug}`} stock="folder"
                  className={styles.folderDetail} data-open-folder-jacket="" role="region" aria-label={`${currentFolder.need.title} strategies`}>
                  <FiledStrategyDeck key={currentFolder.need.slug} entries={filedEntries}
                    paper={writingPaper} writingOpen={addFormOpen}
                    tab={<StorageFolderTab ref={folderCloseButton} need={currentFolder.need} count={currentFolder.matching.length}
                      aria-label={`Close ${currentFolder.need.title} strategies`}
                      data-folder-swipe-handle onPointerDown={startCloseSwipe} onPointerUp={event => finishCloseSwipe(event, closePocket)}
                      onPointerCancel={() => { swipeStart.current = null; suppressCloseClick.current = true; }}
                      onClick={event => { if (event.detail === 0 || !suppressCloseClick.current) closePocket(); suppressCloseClick.current = false; }} />}
                    details={<ActionLink material="key" size="icon" to={`/needs/${currentFolder.need.slug}`}
                      aria-label={`Close bag and open ${currentFolder.need.title} need details`} title="Need details"><LineIcon name="info" /></ActionLink>}
                    withdrawnId={withdrawn?.needSlug === currentFolder.need.slug ? withdrawn.entry.id : undefined}
                    onRemove={entry => withdrawCard(entry, currentFolder.need.slug)}
                    onManage={entry => openStrategiesForNeed(currentFolder.need.slug, entry.id)} />
                </DisclosurePanel>}
              </Surface>
            ) : (
              <Surface as="section" id="inventory-strategies-panel" className={styles.viewPanel} material="collection" role="region" aria-label="Strategies">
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
                              ? <Action key={slug} material="word" aria-label={`Open ${need.title} folder`} onClick={() => openPocketForCard(slug)}>{need.title}</Action>
                              : <PrintedNote key={slug} as="span" size="caption">{slug}</PrintedNote>;
                          })}</div>
                          <div className={styles.cardMeta}>
                            <PrintedNote as="small" size="caption">{entry.personal ? 'Personal strategy' : 'Saved strategy'} · In your bag</PrintedNote>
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

          {!(view === 'needs' && currentFolder) && writingPaper}
        </div>
      </StorageCase>
      {editor}
    </ModalBackdrop>, document.body,
  );
}

/** Saved records supply the exact same card face and deck as Need pages.
 * Management is the only inventory-specific card action. */
function FiledStrategyDeck({ entries, tab, details, paper, writingOpen, onManage, onRemove, withdrawnId }: { entries: InventoryStrategy[]; tab: ReactNode; details: ReactNode; paper: ReactNode; writingOpen: boolean; onManage: (entry: InventoryStrategy) => void; onRemove: (entry: InventoryStrategy) => void; withdrawnId?: string | undefined }) {
  const [order, setOrder] = useState<string[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showAll, setList] = useState(false);
  const byId = new Map(entries.map(entry => [entry.id, entry]));
  const cards = [...order.map(id => byId.get(id)).filter((entry): entry is InventoryStrategy => Boolean(entry)),
    ...entries.filter(entry => !order.includes(entry.id))];
  const count = cards.length;
  const list = showAll && count > 1;
  const index = count ? activeIndex % count : 0;
  return <>
    <div className={styles.folderHeader}>
      {tab}
      <div className={styles.folderKeys}>
        {details}
        {!writingOpen && count > 1 && <StrategyDeckToolbar compact list={list} onToggle={() => setList(value => !value)} onShuffle={() => {
          const ids = cards.map(card => card.id);
          for (let i = ids.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [ids[i], ids[j]] = [ids[j]!, ids[i]!];
          }
          setOrder(ids); setActiveIndex(0);
        }} />}
      </div>
    </div>
    <div className={styles.folderBody} data-open-folder-body="" data-writing-open={writingOpen || undefined}>
    {paper}
    {!writingOpen && count > 0 ? <StrategyDeck fit list={list} count={count} activeIndex={index} onMove={offset => setActiveIndex(current => (current + offset + count) % count)}>
      {cards.map((entry, i) => {
        const contributor = [entry.contributor?.name ?? entry.firstName, entry.contributor?.location ?? entry.location].filter(Boolean).join(' • ');
        const source = entry.strategySlug ? strategiesBySlug.get(entry.strategySlug) : undefined;
        const evidence = !entry.personal && source?.provenance === 'system' ? source.evidence : undefined;
        return <StrategyDeckCard key={entry.id} slug={entry.strategySlug || entry.id} index={i} activeIndex={index}
          count={count} list={list} title={entry.title} description={entry.description} contributor={contributor}
          citation={evidence ? <ReferenceLink href={evidence.url} target="_blank" rel="noreferrer noopener"
            title={evidence.description} aria-label={evidence.description ? `Supporting source: ${evidence.description}` : 'Supporting source'}>Supporting source ↗</ReferenceLink> : null}>
          <SaveControl compact saved={withdrawnId !== entry.id} disabled={withdrawnId === entry.id} onClick={() => onRemove(entry)} />
          {withdrawnId !== entry.id && <Action material="text" aria-label={`Open ${entry.title} in Strategies`} onClick={() => onManage(entry)}>Manage</Action>}
        </StrategyDeckCard>;
      })}
    </StrategyDeck> : null}
    </div>
  </>;
}
