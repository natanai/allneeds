import { PrintedRow, PrintedNote, LineIcon, PageHeading, SectionHeading, Action, TextRouteLink, SearchField, StepProgress, Notice, Surface, DisclosureTrigger, ReferenceLink, WritingField, TaskChoice, PageFrame, PageFrameBar, PageFrameDisplay, PageCustomizerAction, WordLabel, UndoNotice, Disclosure, Readout, NumberedGuide, FieldCaption } from '../../ui';
import { type MouseEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';

import { MagnetBoard } from '../../components/magnets/MagnetBoard';
import type { MagnetBoardItem } from '../../components/magnets/MagnetBoard';
import { OverlayShell } from '../../components/overlays/OverlayShell';
import { IntensitySlider, formatIntensityRating } from '../../components/intensity/IntensitySlider';
import bodyRegionsRaw from '../../data/body-regions.json';
import { assetPath, needsBySlug } from '../../data/catalog';
import { ALEXITHYMIA_SUPPORT_LABEL } from '../../data/productLanguage';
import { analyzeObservation, selectExactObservationEntities } from '../../domain/observationInference';
import {
  clearAlexithymiaDraft,
  CheckInDraftConflict,
  readAlexithymiaDraft,
  readJournalDraft,
  writeAlexithymiaDraftAgainst,
  writeJournalDraft,
} from '../../persistence/workflowDrafts';
import type { AlexithymiaDraft } from '../../persistence/workflowDrafts';
import { readMagnetPlayPreference } from '../../persistence/magnetLayoutStore';
import { useWorkflowDraftPersistence } from '../../persistence/useWorkflowDraftPersistence';
import {
  BodyClueSheet,
  CandidateSheet,
  FeelingShapeSheet,
  NeedCatalogSheet,
  SupportSheet,
  type BodyRegion,
} from './AlexithymiaSupportSheets';
import { alexithymiaCandidates, shapeDimensions } from './alexithymiaData';
import {
  roundedMatchPercent,
  scoreCandidateClues,
  selectedShapeDimensions,
} from './alexithymiaMath';
import {
  statementFromDraft,
  supportStatementBasis,
  suggestedNeedsForTerms,
  catalogOnlyTerms,
  customTermId,
  customWorkingTerm,
  fauxFeelingTerms,
  profileTerms,
  supportTermIndex,
  type SupportTerm,
} from './alexithymiaTerms';
import { checkInVisit, type CheckInLocationState } from './checkInNavigation';
import { createCheckInDraft as emptyDraft, journalDraftFromCheckIn, withWordChoice } from './checkInDraft';
import { shapeWithJournalMood } from './shapeCoordinates';
import { checkInSteps as stageSteps, CHECK_IN_STAGE_COUNT } from './checkInStages';
import styles from './AlexithymiaSupportPage.module.css';

type SheetKind = 'info' | 'matching' | 'body' | 'shape' | 'candidate' | 'dismissed' | 'needs' | 'observation' | 'need-preview' | 'replace-statement' | null;
type WordFilter = 'matches' | 'all' | 'mine';
const compactWordsQuery = '(max-width: 640px)';

const bodyRegions = bodyRegionsRaw as unknown as BodyRegion[];
const bodyOptionById = new Map(bodyRegions.flatMap((region) => region.options.map((option) => [option.id, {
  ...option,
  regionLabel: region.label,
}])));

function shapeClueLabel(dimension: string, value: number) {
  const labels: Record<string, string> = {
    pleasantness: 'Pleasant or unpleasant',
    energy: 'Energy',
    power: 'Ability to influence what happens',
    expectedness: 'Familiar or surprising',
  };
  return dimension === 'pleasantness' || dimension === 'energy'
    ? `${labels[dimension]}: ${Math.round(value * 10 - 5) > 0 ? '+' : ''}${Math.round(value * 10 - 5)}`
    : `${labels[dimension] ?? dimension}: ${Math.round(value * 4) + 1}/5`;
}

function roleTone(term: SupportTerm, decision?: AlexithymiaDraft['decisions'][string]) {
  if (decision === 'fits') return 'positive' as const;
  if (decision === 'maybe') return 'attention' as const;
  if (term.role === 'faux-feeling') return 'quiet' as const;
  return 'selection' as const;
}

function wordDecisionLabel(decision?: AlexithymiaDraft['decisions'][string]) {
  return decision === 'fits' ? 'Fits' : decision === 'maybe' ? 'Maybe' : decision === 'not-this-time' ? 'Not this time' : undefined;
}









function keepTextareaFocus(event: MouseEvent<HTMLButtonElement>) {
  if (document.activeElement instanceof HTMLTextAreaElement) event.preventDefault();
}

function MatchingSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <SupportSheet open={open} title="How matching works" titleId="alex-matching-sheet-title" onClose={onClose}>
      <PrintedNote><strong>Short version:</strong> the app compares only the clues you choose with fixed descriptions of emotion words. It suggests possibilities; it does not decide what you feel.</PrintedNote>
      <NumberedGuide aria-label="How matching works" items={[
        {label:'You choose clues',note:'Use body sensations, broad overall-feeling ratings, both, or browse without matching.'},
        {label:'The app compares fixed profiles',note:'Only the clues you chose are compared with reviewed descriptions for each word.'},
        {label:'You decide what fits',note:'More than one word can fit, or none yet. Fits and Maybe are your choices.'}
      ]} />
      <Surface as="section" material="printedSection" className={styles.detectedTerms} aria-label="What a match percentage means">
        <SectionHeading purpose="group">A percentage is similarity, not certainty</SectionHeading>
        <PrintedNote><strong>86% match</strong> means that word’s fixed profile is similar to the clues you chose. It does not mean there is an 86% chance that this is what you feel.</PrintedNote>
      </Surface>
      <PrintedNote>Clue-match percentages do not use your observation text. Possibilities brought from Observations are labeled separately; you choose which words and Needs to keep.</PrintedNote>
      <PrintedNote>The app does not diagnose anything or send the check-in to a language model.</PrintedNote>
      <PrintedNote size="caption" className={styles.helperLink}><ReferenceLink href={assetPath('docs/alexithymia-support-methods.md')} target="_blank" rel="noreferrer">Full technical methods &amp; sources ↗</ReferenceLink></PrintedNote>
    </SupportSheet>
  );
}

export function AlexithymiaSupportPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const routeState = (location.state as CheckInLocationState | null)?.checkIn;
  const [savedAtEntry] = useState(() => readAlexithymiaDraft());
  const [initialDraft] = useState(() => {
    const saved = savedAtEntry ?? emptyDraft();
    return { ...saved, checkInId: saved.checkInId ?? crypto.randomUUID(),
      statementBasis: saved.statementBasis ?? supportStatementBasis(saved),
      statement: saved.statement.trim() && !saved.statementEdited ? statementFromDraft(saved) : saved.statement,
    };
  });
  const [draft, setDraft] = useState<AlexithymiaDraft>(initialDraft);
  const [entryVisible, setEntryVisible] = useState(!(routeState?.visit === checkInVisit && routeState.id === initialDraft.checkInId));
  const [sheet, setSheet] = useState<SheetKind>(null);
  const [activeTermId, setActiveTermId] = useState<string | null>(null);
  const [previewNeed, setPreviewNeed] = useState<string | null>(null);
  const wordFilter: WordFilter = draft.wordFilter ?? 'matches';
  const wordQuery = draft.wordQuery ?? '';
  const otherWordsOpen = draft.otherWordsOpen ?? (Boolean(wordQuery.trim()) || wordFilter === 'mine');
  const needQuery = draft.needQuery ?? '';
  const setWordFilter = (wordFilter: WordFilter, clearQuery = false) => updateDraft((current) => {
    const wordQuery = clearQuery ? '' : current.wordQuery;
    return { ...current, wordFilter, wordQuery, otherWordsOpen: Boolean(wordQuery?.trim()) || wordFilter === 'mine' };
  });
  const setWordQuery = (wordQuery: string) => updateDraft((current) => ({
    ...current, wordQuery, otherWordsOpen: Boolean(wordQuery.trim()) || current.wordFilter === 'mine',
  }));
  const setNeedQuery = (needQuery: string) => updateDraft((current) => ({ ...current, needQuery }));
  const [wordPlayMode, setWordPlayMode] = useState(() => readMagnetPlayPreference('alexithymia-words'));
  const [partialPlayMode, setPartialPlayMode] = useState(() => readMagnetPlayPreference('alexithymia-partial-words'));
  const [otherWordPlayMode, setOtherWordPlayMode] = useState(() => readMagnetPlayPreference('alexithymia-other-words'));
  const [selectedWordPlayMode, setSelectedWordPlayMode] = useState(() => readMagnetPlayPreference('alexithymia-selected-words'));
  const [needPlayMode, setNeedPlayMode] = useState(() => readMagnetPlayPreference('alexithymia-needs'));
  const [suggestedNeedPlayMode, setSuggestedNeedPlayMode] = useState(() => readMagnetPlayPreference('alexithymia-suggested-needs'));
  const [status, setStatus] = useState('');
  const [reading, setReading] = useState(false);
  const readingRef = useRef<SpeechSynthesisUtterance | null>(null);
  const stopReading = useCallback(() => {
    const utterance = readingRef.current;
    if (!utterance) return;
    readingRef.current = null;
    utterance.onend = null;
    utterance.onerror = null;
    setReading(false);
    setStatus('Reading stopped.');
    window.speechSynthesis.cancel();
  }, []);
  useEffect(() => stopReading, [stopReading, draft.statement, draft.stage, entryVisible, location.key]);
  const [storageError, setStorageError] = useState('');
  const [journalConflict, setJournalConflict] = useState(false);
  const [undo, setUndo] = useState<{ draft: AlexithymiaDraft; message: string } | null>(null);
  const pageRef = useRef<HTMLElement>(null);
  const displayRef = useRef<HTMLElement>(null);
  const [compactViewport, setCompactViewport] = useState(() => window.matchMedia(compactWordsQuery).matches);
  useEffect(() => {
    const query = window.matchMedia(compactWordsQuery);
    const update = () => setCompactViewport(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  const expectedStored = useRef(savedAtEntry);
  const persistDraft = useCallback((next: AlexithymiaDraft) => {
    const saved = writeAlexithymiaDraftAgainst(next, expectedStored.current);
    expectedStored.current = saved?.data ?? null;
    return saved;
  }, []);
  const persistenceMessage = (error: unknown) => error instanceof CheckInDraftConflict ? error.message
    : 'This check-in could not be kept on this device. Keep it open and check available storage.';
  const draftRef = useWorkflowDraftPersistence(draft, persistDraft, 180, (error) => {
    setStorageError(error ? persistenceMessage(error) : '');
  });

  useLayoutEffect(() => {
    const state = (location.state as CheckInLocationState | null)?.checkIn;
    setUndo(null);
    setSheet(null);
    if (state?.visit === checkInVisit && state.id === draftRef.current.checkInId) {
      setEntryVisible(false);
      setDraft((current) => current.stage === state.stage ? current : { ...current, stage: state.stage });
    } else setEntryVisible(true);
  }, [location.key, location.state, draftRef]);

  // With enlarged text or a short screen the two rails can consume the entire
  // viewport. Let the whole instrument scroll when its display would be too short.
  useLayoutEffect(() => {
    const frame = pageRef.current;
    if (!frame || entryVisible || !compactViewport) return;
    const bars = Array.from(frame.children).filter(node => node.getAttribute('data-page-part') === 'controls');
    function measure() {
      if (!frame) return;
      const occupied = bars.reduce((sum, bar) => sum + bar.getBoundingClientRect().height, 0);
      frame.toggleAttribute('data-scroll-instrument', frame.clientHeight - occupied < frame.clientHeight * .38);
      const keys = bars.find(bar => bar.tagName === 'FOOTER');
      frame.toggleAttribute('data-tall-keys', !!keys && keys.getBoundingClientRect().height > frame.clientHeight / 2);
    }
    measure();
    const observer = new ResizeObserver(measure);
    [frame, ...bars].forEach(node => observer.observe(node));
    return () => {
      observer.disconnect();
      frame.removeAttribute('data-scroll-instrument');
      frame.removeAttribute('data-tall-keys');
    };
  }, [entryVisible, compactViewport]);

  useLayoutEffect(() => {
    if (entryVisible) return;
    const state = (location.state as CheckInLocationState | null)?.checkIn;
    const top = state?.restoreScroll ? draftRef.current.scrollTop ?? 0 : 0;
    const frame = requestAnimationFrame(() => {
      const page = pageRef.current;
      if (!page) return;
      // A delayed stage-entry announcement must never steal focus or scroll
      // away from a field the user has already begun to operate. Safari can
      // focus a textarea between the route commit and this animation frame.
      const active = document.activeElement;
      if (active && page.contains(active) && active.matches('textarea,input,select,[contenteditable="true"]')) return;
      const scroller = getComputedStyle(page).position === 'fixed' ? (page.hasAttribute('data-scroll-instrument') ? page : displayRef.current ?? page) : window;
      scroller.scrollTo({ top, behavior: 'instant' });
      page.querySelector<HTMLElement>('h1')?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [draft.stage, entryVisible, location.key, location.state, draftRef]);

  const bodySelections = useMemo(() => Object.entries(draft.selectedCues).flatMap(([id, intensity]) => {
    const option = bodyOptionById.get(id);
    return option && intensity > 0 ? [{ option, intensity }] : [];
  }), [draft.selectedCues]);
  const shapeDimensionList = selectedShapeDimensions(draft.shape);
  const scores = useMemo(
    () => scoreCandidateClues(alexithymiaCandidates, bodySelections, draft.shape),
    [bodySelections, draft.shape],
  );
  const scoreByCandidateKey = useMemo(
    () => new Map(scores.map((score) => [score.key, score])),
    [scores],
  );
  const termIndex = useMemo(() => supportTermIndex(draft.customTerms), [draft.customTerms]);
  const selectedTerms = draft.termOrder
    .map((id) => termIndex.get(id))
    .filter((term): term is SupportTerm => Boolean(term))
    .filter((term) => draft.decisions[term.id] === 'fits' || draft.decisions[term.id] === 'maybe');
  const observationMatches = useMemo(
    () => selectExactObservationEntities(analyzeObservation(draft.observation)),
    [draft.observation],
  );
  const observationTermIds = new Set(draft.observationSuggestions?.termIds ?? []);
  const observationTerms = [...observationTermIds].flatMap((id) => {
    const term = termIndex.get(id);
    return term && draft.decisions[id] !== 'not-this-time' ? [term] : [];
  });
  const observationSource = draft.observationSuggestions?.text === draft.observation.trim()
    ? 'From your observation' : 'From your earlier observation';
  const observationNeeds = [...new Set([
    ...(draft.observationSuggestions?.needSlugs ?? []),
    ...observationMatches.needs.map((need) => need.slug),
  ])].flatMap((slug) => {
    const need = needsBySlug.get(slug);
    return need && !draft.selectedNeeds.includes(slug) ? [need] : [];
  });
  const cueLabels = bodySelections.map(({ option }) => option.title);
  const clueTray = [
    ...bodySelections.map(({ option, intensity }) => ({ id: `body:${option.id}`, label: `${option.title} · ${Number((intensity / 10).toFixed(1))}/10` })),
    ...shapeDimensionList.map((dimension) => ({ id: `shape:${dimension}`, label: shapeClueLabel(dimension, draft.shape[dimension] ?? 0) })),
    ...(draft.bodyClear ? [{ id: 'body:unclear', label: 'No clear body clues' }] : []),
    ...(draft.overallMood ? [{ id: 'shape:other', label: draft.overallMood === 'mixed' ? 'Mixed feelings' : 'Overall feeling: not sure' }] : []),
  ];
  const canCompare = bodySelections.length > 0 || shapeDimensionList.length >= 2;

  const completeMatches = profileTerms.map((term) => ({
    term,
    score: scoreByCandidateKey.get(term.candidate!.key)!,
  })).filter(({ score, term }) => (
    score.complete
    && (score.clueMatch ?? 0) > 0
    && draft.decisions[term.id] !== 'not-this-time'
  )).sort((left, right) => (
    (right.score.clueMatch ?? 0) - (left.score.clueMatch ?? 0)
    || left.term.label.localeCompare(right.term.label)
  ));
  const partialMatches = profileTerms.map((term) => ({
    term,
    score: scoreByCandidateKey.get(term.candidate!.key)!,
  })).filter(({ score, term }) => (
    score.usedChannels.length > 0
    && !score.complete
    && draft.decisions[term.id] !== 'not-this-time'
  ));

  const allSearchTerms = useMemo(() => [
    ...profileTerms,
    ...catalogOnlyTerms,
    ...fauxFeelingTerms,
    ...draft.customTerms.map(customWorkingTerm),
  ], [draft.customTerms]);
  const normalizedWordQuery = wordQuery.trim().toLocaleLowerCase();
  const visibleTerms = useMemo(() => {
    const scope = wordFilter === 'mine' ? selectedTerms
      : wordFilter === 'all' ? allSearchTerms : [...new Map([
        ...observationTerms, ...completeMatches.map(({ term }) => term),
      ].map((term) => [term.id, term])).values()];
    return scope.filter((term) => draft.decisions[term.id] !== 'not-this-time')
      .filter((term) => !normalizedWordQuery || term.label.toLocaleLowerCase().includes(normalizedWordQuery))
      .sort((left, right) => wordFilter === 'matches' ? 0 : left.label.localeCompare(right.label));
  }, [allSearchTerms, completeMatches, normalizedWordQuery, selectedTerms, wordFilter, observationTerms]);

  const dismissedTerms = allSearchTerms.filter((term) => draft.decisions[term.id] === 'not-this-time');
  const dismissedMatches = normalizedWordQuery
    ? dismissedTerms.filter((term) => term.label.toLocaleLowerCase().includes(normalizedWordQuery)).length : 0;
  const emptyWordsMessage = dismissedMatches
    ? `${dismissedMatches} matching ${dismissedMatches === 1 ? 'word is' : 'words are'} dismissed for this check-in. Use Show dismissed words to restore ${dismissedMatches === 1 ? 'it' : 'them'}.`
    : normalizedWordQuery ? `No words in this view match “${wordQuery}”. Try All words, or keep your own word.`
      : wordFilter === 'mine' ? 'No words selected yet. You can continue without a word.'
        : 'No matching words to show. Try All words, or continue without a word.';
  function wordItem(term: SupportTerm, id: string, context?: string): MagnetBoardItem {
    const score = term.candidate ? scoreByCandidateKey.get(term.candidate.key) : null;
    const percent = score?.complete ? roundedMatchPercent(score.clueMatch) : null;
    const decision = draft.decisions[term.id];
    const choice = wordDecisionLabel(decision);
    const isFeeling = term.role === 'feeling';
    const kept = decision === 'fits' || decision === 'maybe';
    context ??= observationTermIds.has(term.id) ? observationSource : percent === null ? undefined : `${percent}% clue match`;
    const intensity = draft.feelingIntensities?.[term.id];
    const openOptions = () => { setActiveTermId(term.id); setSheet('candidate'); };
    return {
      id,
      label: term.label,
      annotation: decision === 'maybe' ? 'Maybe' : isFeeling ? intensity?.toString() ?? '' : undefined,
      tone: kept ? roleTone(term, decision) : 'quiet',
      selected: decision === 'fits',
      ariaLabel: [term.label, term.roleLabel, isFeeling || decision === 'maybe' ? choice : undefined, context].filter(Boolean).join(', '),
      ariaHasPopup: isFeeling ? 'dialog' : undefined,
      ariaPressed: isFeeling ? undefined : kept,
      onActivate: isFeeling ? openOptions : () => kept ? clearTerm(term) : decideTerm(term, 'fits'),
      actions: <>
        <Action type="button" material="quiet" size="icon" aria-label={`Options for ${term.label}`} aria-haspopup="dialog" onClick={openOptions}>
          <LineIcon name="search" detail />
        </Action>
        <Action type="button" material="quiet" size="icon" aria-label={`Not this time: ${term.label}`} onClick={() => dismissTerm(term)}><LineIcon name="close" /></Action>
      </>,
      controls: isFeeling ? <IntensitySlider
        appearance="line" label={`${term.label} intensity`} value={intensity ?? 0} min={0} max={10} step={1}
        valueText={intensity === undefined ? (decision === 'maybe' ? 'Maybe; intensity not rated' : 'Not selected') : `${intensity} out of 10, Fits`}
        onChange={(value) => rateTerm(term, value)}
      /> : undefined,
    };
  }
  const visibleWordItems = visibleTerms.filter((term) => term.role === 'feeling').map((term) => wordItem(term, `alex-word-${term.id}`));
  const partialTerms = !normalizedWordQuery && wordFilter === 'matches'
    ? partialMatches.filter(({ term }) => !observationTermIds.has(term.id)).map(({ term }) => term) : [];
  const partialWordItems = partialTerms.filter((term) => term.role === 'feeling')
    .map((term) => wordItem(term, `alex-partial-${term.id}`, 'Some clues cannot be compared'));
  const otherWordItems = [
    ...visibleTerms.filter((term) => term.role !== 'feeling').map((term) => wordItem(term, `alex-word-${term.id}`)),
    ...partialTerms.filter((term) => term.role !== 'feeling').map((term) => wordItem(term, `alex-partial-${term.id}`, 'Some clues cannot be compared')),
  ];
  const activeTerm = activeTermId ? termIndex.get(activeTermId) ?? null : null;
  const activeScore = activeTerm?.candidate
    ? scoreByCandidateKey.get(activeTerm.candidate.key) ?? null
    : null;
  const exactSearchTerm = normalizedWordQuery
    ? allSearchTerms.find((term) => term.label.toLocaleLowerCase() === normalizedWordQuery)
    : null;
  const selectedNeedItems: MagnetBoardItem[] = draft.selectedNeeds.flatMap((slug) => {
    const need = needsBySlug.get(slug);
    return need ? [{
      id: `alex-selected-need-${slug}`,
      label: need.title,
      detail: 'Open ways to support this Need',
      badge: 'Need',
      kind: 'need' as const,
      tone: 'positive' as const,
      needSlug: slug,
      onActivate: () => openReference(`/needs/${slug}`),
      ariaLabel: `${need.title}, selected Need, open ways to support it`,
    }] : [];
  });
  const selectedWordItems: MagnetBoardItem[] = selectedTerms.map((term) => {
    const decision = draft.decisions[term.id];
    const intensity = draft.feelingIntensities?.[term.id];
    const detail = decision === 'fits'
      ? `Fits${intensity === undefined ? '' : ` · Intensity ${intensity}/10`}`
      : 'Maybe';
    return {
      id: `alex-selected-word-${term.id}`,
      label: term.label,
      detail,
      badge: term.roleLabel,
      kind: term.role === 'feeling' ? 'feeling' : 'default',
      tone: roleTone(term, decision),
      ...(term.role === 'feeling' && term.catalogSlug
        ? { iconUrl: assetPath(`icons/feelings/${term.catalogSlug}.svg`) } : {}),
      ariaLabel: `${term.label}, ${term.roleLabel}, ${detail}, show description`,
      ariaHasPopup: 'dialog',
      onActivate: () => {
        setActiveTermId(term.id);
        setSheet('candidate');
      },
    };
  });
  const suggestedNeedItems: MagnetBoardItem[] = suggestedNeedsForTerms(selectedTerms, draft.decisions)
    .map(({ need, fromFeelings }) => {
      const selected = draft.selectedNeeds.includes(need.slug);
      const source = `From ${fromFeelings.map((feeling) => feeling.title).join(', ')}`;
      return {
        id: `alex-suggested-need-${need.slug}`,
        label: need.title,
        kind: 'need',
        badge: 'Need',
        detail: source,
        tone: selected ? 'positive' : 'selection',
        selected,
        needSlug: need.slug,
        ariaLabel: `${need.title}, possible Need, ${source}${selected ? ', selected' : ''}`,
        onActivate: () => toggleNeed(need.slug),
      };
    });

  function toggleNeed(slug: string) {
    updateDraft((current) => ({ ...current, selectedNeeds: current.selectedNeeds.includes(slug)
      ? current.selectedNeeds.filter((value) => value !== slug)
      : [...current.selectedNeeds, slug],
    }));
  }

  function updateDraft(update: (current: AlexithymiaDraft) => AlexithymiaDraft) {
    setUndo(null);
    setDraft((current) => {
      const next = { ...update(current), updatedAt: new Date().toISOString() };
      if (current.statement.trim() && !current.statementEdited && !next.statementEdited
        && supportStatementBasis(current) !== supportStatementBasis(next)) {
        next.statement = statementFromDraft(next);
        next.statementBasis = supportStatementBasis(next);
      }
      return next;
    });
  }

  function clearWithUndo(update: (current: AlexithymiaDraft) => AlexithymiaDraft, message: string) {
    const before = draft;
    updateDraft(update);
    setUndo({ draft: before, message });
  }

  function goToStage(stage: number, restoreScroll = false) {
    setStatus('');
    setJournalConflict(false);
    updateDraft((current) => ({ ...current, stage }));
    setEntryVisible(false);
    void navigate('/alexithymia-support', { state: { checkIn: {
      visit: checkInVisit, id: draft.checkInId!, stage, restoreScroll, previousStage: draft.stage,
    } } satisfies CheckInLocationState });
  }

  function openReference(to: string) {
    const page = pageRef.current!;
    const next = { ...draftRef.current, scrollTop: getComputedStyle(page).position === 'fixed'
      ? (page.hasAttribute('data-scroll-instrument') ? page : displayRef.current ?? page).scrollTop : window.scrollY };
    try {
      persistDraft(next);
      draftRef.current = next;
      void navigate(to, { state: { returnToCheckIn: { id: next.checkInId! } } satisfies CheckInLocationState });
    } catch (error) { setStorageError(persistenceMessage(error)); }
  }

  function toggleReadAloud() {
    if (readingRef.current) {
      stopReading();
      return;
    }
    if (typeof window.speechSynthesis?.speak !== 'function' || typeof SpeechSynthesisUtterance !== 'function') {
      setStatus('Read aloud is unavailable in this browser. You can copy your statement instead.');
      return;
    }
    if (!draft.statement.trim()) return;
    try {
      const utterance = new SpeechSynthesisUtterance(draft.statement);
      const finish = (message: string) => {
        if (readingRef.current !== utterance) return;
        readingRef.current = null;
        setReading(false);
        setStatus(message);
      };
      utterance.onend = () => finish('Finished reading your statement.');
      utterance.onerror = (event) => finish(event.error === 'canceled' || event.error === 'interrupted'
        ? 'Reading stopped.' : 'Read aloud could not finish. You can copy your statement instead.');
      window.speechSynthesis.cancel();
      readingRef.current = utterance;
      setReading(true);
      setStatus('Reading your statement aloud.');
      window.speechSynthesis.speak(utterance);
    } catch {
      readingRef.current = null;
      setReading(false);
      setStatus('Read aloud is unavailable in this browser. You can copy your statement instead.');
    }
  }

  function previewWord(route: string) {
    const term = [...termIndex.values()].find((item) => item.route === route);
    if (term) { setActiveTermId(term.id); setSheet('candidate'); }
  }

  function decideTerm(term: SupportTerm, decision: AlexithymiaDraft['decisions'][string], intensity?: number) {
    updateDraft((current) => withWordChoice(current, term, decision, intensity));
  }

  function clearTerm(term: SupportTerm) {
    updateDraft((current) => withWordChoice(current, term, undefined));
    setStatus(`${term.label} is not selected.`);
  }

  function rateTerm(term: SupportTerm, value: number) {
    if (value === 0) clearTerm(term);
    else decideTerm(term, 'fits', value);
  }

  function dismissTerm(term: SupportTerm) {
    clearWithUndo((current) => withWordChoice(current, term, 'not-this-time'), `${term.label} dismissed for this check-in.`);
    setSheet(null);
    setStatus('');
  }

  function undoChange() {
    if (!undo) return;
    const previous = undo.draft;
    updateDraft(() => previous);
    setStatus('Previous choices restored.');
  }

  function useCustomWord() {
    const label = wordQuery.trim();
    if (!label) return;
    const id = customTermId(label);
    updateDraft((current) => ({
      ...current,
      customTerms: current.customTerms.some((term) => customTermId(term) === id)
        ? current.customTerms
        : [...current.customTerms, label],
    }));
    setActiveTermId(id);
    window.requestAnimationFrame(() => setSheet('candidate'));
  }

  function continueToNeeds() {
    updateDraft((current) => ({ ...current, noWordYet: !selectedTerms.length }));
    goToStage(4);
  }

  function buildSentence(replaceEdited = false) {
    if (draft.statementEdited && draft.statement.trim() && !replaceEdited) {
      setSheet('replace-statement');
      return;
    }
    const replace = (current: AlexithymiaDraft) => ({ ...current, statement: statementFromDraft(current),
      statementEdited: false, statementBasis: supportStatementBasis(current),
    });
    if (draft.statement.trim()) clearWithUndo(replace, 'Previous wording replaced.');
    else updateDraft(replace);
    setSheet(null);
    setStatus('Your draft sentence is ready to edit.');
  }

  function addToJournal() {
    if (readJournalDraft()) {
      setJournalConflict(true);
      setStatus('Your Journal has an unfinished page. Open it to save or clear it, then return to this check-in.');
      return;
    }
    try {
      persistDraft(draftRef.current);
      writeJournalDraft(journalDraftFromCheckIn(draftRef.current));
      openReference('/inventory/journal?compose=new');
    } catch (error) { setStorageError(error instanceof CheckInDraftConflict ? error.message : 'The Journal draft could not be saved. Keep this check-in open and check available device storage.'); }

  }

  function resetCheckIn(startImmediately = false) {
    if (draft.stage > 0 && !window.confirm(
      'Start a new check-in? This clears the previous check-in on this device. Saved Journal entries will not change.',
    )) return;
    const next = { ...emptyDraft(), stage: startImmediately ? 1 : 0 };
    try { clearAlexithymiaDraft(); expectedStored.current = null; }
    catch (error) { setStorageError(persistenceMessage(error)); return; }
    draftRef.current = next;
    setDraft(next);
    setEntryVisible(!startImmediately);
    setSheet(null);
    setActiveTermId(null);
    setWordFilter('matches', true);
    setNeedQuery('');
    setStatus('');
    setUndo(null);
    setJournalConflict(false);
    void navigate('/alexithymia-support', { replace: true, state: startImmediately ? { checkIn: {
      visit: checkInVisit, id: next.checkInId!, stage: 1,
    } } satisfies CheckInLocationState : null });
  }

  const stageTitle = stageSteps[Math.max(0, draft.stage - 1)]?.label ?? 'Check in';

  if (entryVisible) {
    const hasDraft = draft.stage > 0;
    return (
      <PageFrame as="article" data-device-structured="true" className={styles.entry} aria-labelledby="alexithymia-title">
        <div className={styles.entryMain}>
          <PageFrameDisplay className={styles.entryDisplay}>
          <header>
            <FieldCaption>{ALEXITHYMIA_SUPPORT_LABEL}</FieldCaption>
            <PageHeading purpose="intro" id="alexithymia-title">Find words for right now</PageHeading>
            <PrintedNote>Use any clues you can notice. The app can compare possible words, but you decide what fits.</PrintedNote>
          </header>
          <NumberedGuide aria-label="Five check-in steps" items={stageSteps} />
          {hasDraft ? (
            <PrintedNote className={styles.savedCheckInNote}>A previous check-in is saved on this device{draft.updatedAt ? ` · ${new Date(draft.updatedAt).toLocaleString()}` : ''}. Continue at {stageSteps[Math.max(0, draft.stage - 1)]?.label ?? 'your last step'}, or begin fresh.</PrintedNote>
          ) : null}
          </PageFrameDisplay>
          <PageFrameBar className={styles.entryActions}>
            <Action type="button" material="key" intent="primary" className={styles.primaryButton} onClick={() => {
              if (hasDraft) resetCheckIn(true);
              else goToStage(1);
            }}>
              {hasDraft ? 'Start new check-in' : 'Start check-in'}<LineIcon name="forward" />
            </Action>
            {hasDraft ? (
              <Action type="button" material="key" className={styles.textButton} onClick={() => goToStage(draft.stage, true)}>
                Continue previous check-in
              </Action>
            ) : null}
            <Action type="button" material="key" size="icon" className={styles.iconButton} aria-label="About this feeling check-in" onClick={() => setSheet('info')}><LineIcon name="info" /></Action>
          </PageFrameBar>
        </div>
        <SupportSheet open={sheet === 'info'} title="About this check-in" titleId="alex-info-sheet-title" onClose={() => setSheet(null)}>
          <PrintedNote>Alexithymia means having difficulty identifying or describing feelings. You do not need that label or a diagnosis to use this page.</PrintedNote>
          <PrintedNote>This is a support tool, not a test, diagnosis, or therapy. It cannot determine what you feel.</PrintedNote>
          <PrintedNote>You can use any clues that are available, keep more than one possible word, or choose no word yet.</PrintedNote>
          <PrintedNote size="caption" className={styles.helperLink}><ReferenceLink href="#matching-explanation" aria-haspopup="dialog" onClick={(event) => { event.preventDefault(); setSheet('matching'); }}>How matching works</ReferenceLink></PrintedNote>
        </SupportSheet>
        <MatchingSheet open={sheet === 'matching'} onClose={() => setSheet(null)} />
      </PageFrame>
    );
  }

  const storageNotice = storageError ? <Notice tone="error">{storageError}</Notice> : null;
  const bodyChoiceStatus = draft.bodyClear ? 'Nothing clear right now.' : bodySelections.length ? `${bodySelections.length} ${bodySelections.length === 1 ? 'cue' : 'cues'} selected.` : undefined;
  const shapeChoiceStatus = draft.overallMood ? (draft.overallMood === 'mixed' ? 'Mixed feelings selected.' : 'Not sure selected.') : shapeDimensionList.length ? `${shapeDimensionList.length} of 4 ratings chosen.` : undefined;
  const advanceLabel = draft.stage === 2 ? 'Continue to words' : draft.stage === 3 && !selectedTerms.length ? 'Continue without a word' : draft.stage === 4 ? 'Continue to your words' : draft.stage === 5 ? 'Continue in Journal' : 'Continue';
  const advanceDisabled = draft.stage === 5 && !draft.statement.trim() && !draft.observation.trim() && !selectedTerms.length && !draft.selectedNeeds.length && !bodySelections.length && !draft.bodyClear && !draft.noWordYet && !draft.overallMood && !shapeDimensionList.length;
  const back = () => {
    if (draft.stage <= 1) void navigate('/alexithymia-support', { state: null });
    else if (routeState?.previousStage === draft.stage - 1) void navigate(-1);
    else goToStage(draft.stage - 1);
  };
  const advance = () => {
    if (draft.stage === 2) {
      setWordFilter(canCompare || observationTerms.length ? 'matches' : 'all');
      goToStage(3);
    } else if (draft.stage === 3) continueToNeeds();
    else if (draft.stage === 5) addToJournal();
    else goToStage(draft.stage + 1);
  };
  const progress = <StepProgress labels={stageSteps.map(step => step.label)} step={draft.stage} label={`${draft.stage} of ${CHECK_IN_STAGE_COUNT}, ${stageTitle}`} />;


  return (
    <PageFrame as="article" immersive data-device-structured="true" fallbackMaterial="paper" data-workflow-stage={draft.stage} ref={pageRef} className={styles.page} aria-label={`${ALEXITHYMIA_SUPPORT_LABEL}: ${stageTitle}`}>
      <PageFrameBar as="header" className={styles.appBar}>
        <span className={styles.appBarTitle}><FieldCaption translate="no">allneeds.app</FieldCaption><PrintedNote as="small" size="caption">Check-in · {draft.stage} of {CHECK_IN_STAGE_COUNT}</PrintedNote></span>
        <Action type="button" material="key" size="icon" className={styles.iconButton} aria-label="About this check-in" onClick={() => setSheet('info')}><LineIcon name="info" /></Action>
        {compactViewport && <PageCustomizerAction className={styles.iconButton} />}
        <Action type="button" material="key" size="icon" className={styles.iconButton} aria-label="Close check-in" onClick={() => openReference('/feelings')}><LineIcon name="close" /></Action>
      </PageFrameBar>

      <SupportSheet open={sheet === 'info'} title="About this check-in" titleId="alex-info-sheet-title" onClose={() => setSheet(null)}>
        <PrintedNote>Alexithymia means having difficulty identifying or describing feelings. You do not need that label or a diagnosis to use this page.</PrintedNote>
        <PrintedNote>This is a support tool, not a test, diagnosis, or therapy. It cannot determine what you feel.</PrintedNote>
        <PrintedNote>The app compares the clues you choose with general descriptions of emotion words. It cannot know what you feel; you decide what fits.</PrintedNote>
        <PrintedNote size="caption" className={styles.helperLink}><ReferenceLink href="#matching-explanation" aria-haspopup="dialog" onClick={(event) => { event.preventDefault(); setSheet('matching'); }}>How matching works</ReferenceLink></PrintedNote>
      </SupportSheet>
      <MatchingSheet open={sheet === 'matching'} onClose={() => setSheet(null)} />

      {draft.stage === 1 ? (
        <PageFrameDisplay as="section" ref={displayRef} className={`${styles.stage} ${styles.stageOne}`} aria-labelledby="alex-stage-one">
          {storageNotice}
          {undo ? <UndoNotice onUndo={undoChange}>{undo.message}</UndoNotice> : null}
          <header className={styles.stageHeader}>
            {progress}
            <FieldCaption className={styles.stageCaption}>1 of 5 · What happened?</FieldCaption>
            <PageHeading purpose="step" tabIndex={-1} id="alex-stage-one">What are you trying to put into words?</PageHeading>
            <PrintedNote>If it helps, write one or two details someone could have seen or heard, such as what happened or the exact words used.</PrintedNote>
          </header>
          <div className={styles.observationWorkspace}>
            <Surface className={styles.observationPrimary} material="paper">
              <label className={styles.observationField}>
                <span className="visually-hidden">What happened?</span>
                <WritingField
                  rows={7}
                  value={draft.observation}
                  placeholder={'For example: “When we stopped talking after…”'}
                  onChange={(event) => { const observation=event.currentTarget.value; updateDraft((current) => ({ ...current, observation })); }}
                />
              </label>
              {draft.observation.trim() ? <Action type="button" className={styles.textButton} onMouseDown={keepTextareaFocus} onClick={() => clearWithUndo(
                (current) => ({ ...current, observation: '' }), 'Observation cleared.',
              )}>Clear observation</Action> : null}
              {(observationMatches.feelings.length || observationMatches.needs.length || observationMatches.fauxFeelings.length) ? (
                <Surface as="section" material="printedSection" className={styles.detectedTerms} aria-label="Words found in what you wrote">
                  <SectionHeading purpose="group">Words in what you wrote</SectionHeading>
                  <PrintedNote size="caption">Open a recognized word to learn more. The app has not chosen it for you.</PrintedNote>
                  <div>
                    {observationMatches.feelings.map((item) => <Action type="button" key={`feeling-${item.slug}`} onMouseDown={keepTextareaFocus} onClick={() => previewWord(`/feelings/${item.slug}`)}>{item.title}<FieldCaption>Feeling</FieldCaption></Action>)}
                    {observationMatches.needs.map((item) => <Action type="button" key={`need-${item.slug}`} onMouseDown={keepTextareaFocus} onClick={() => { setPreviewNeed(item.slug); setSheet('need-preview'); }}>{item.title}<FieldCaption>Need</FieldCaption></Action>)}
                    {observationMatches.fauxFeelings.map((item) => <Action type="button" key={`faux-${item.slug}`} onMouseDown={keepTextareaFocus} onClick={() => previewWord(`/faux-feelings/${item.slug}`)}>{item.title}<FieldCaption>Faux Feeling</FieldCaption></Action>)}
                  </div>
                  {observationMatches.needs.length ? <PrintedNote size="caption">A Need means something that matters, such as rest, safety, connection, or understanding.</PrintedNote> : null}
                  {observationMatches.fauxFeelings.length ? <PrintedNote size="caption">A Faux Feeling may combine an emotion with an interpretation of what happened. The label does not mean the event was unreal.</PrintedNote> : null}
                </Surface>
              ) : null}
            </Surface>
            <aside className={styles.guideRail}>
              <Action type="button" className={styles.helpButton} onMouseDown={keepTextareaFocus} onClick={() => setSheet('observation')}>Get help describing what happened</Action>
            </aside>
          </div>
        </PageFrameDisplay>
      ) : null}

      {draft.stage === 2 ? (
        <PageFrameDisplay as="section" ref={displayRef} className={`${styles.stage} ${styles.stageClues}`} aria-labelledby="alex-stage-two">
          {storageNotice}
          {undo ? <UndoNotice onUndo={undoChange}>{undo.message}</UndoNotice> : null}
          <header className={styles.stageHeader}>
            {progress}
            <FieldCaption className={styles.stageCaption}>2 of 5 · Clues</FieldCaption>
            <PageHeading purpose="step" tabIndex={-1} id="alex-stage-two">What can you notice right now?</PageHeading>
            <PrintedNote>Use any clue that is available. You can skip the rest.</PrintedNote>
          </header>
          <div className={styles.clueWorkspace}>
            <div className={styles.clueSourceArea}>
              <div className={styles.clueCards}>
                <TaskChoice material="command" title="Body clues" aria-label={bodyChoiceStatus ? `Body clues ${bodyChoiceStatus}` : undefined} descriptionId="check-in-body-description" description={bodyChoiceStatus ?? 'Choose sensations that stand out.'} onClick={() => {
                  if (!draft.openRegion) updateDraft((current) => ({ ...current, openRegion: bodyRegions[0]?.id ?? null }));
                  setSheet('body');
                }} />
                <TaskChoice material="command" title="Overall feeling" aria-label={shapeChoiceStatus ? `Overall feeling ${shapeChoiceStatus}` : undefined} descriptionId="check-in-shape-description" description={shapeChoiceStatus ?? 'Rate pleasantness and energy.'} onClick={() => setSheet('shape')} />
              </div>
            </div>
            <aside className={styles.clueSummary}>
              <Surface as="section" className={styles.clueTray} material="paper" aria-labelledby="your-clues-title">
                <SectionHeading purpose="group" id="your-clues-title">Your clues</SectionHeading>
                {clueTray.length ? <div>{clueTray.map((clue) => <WordLabel key={clue.id}>{clue.label}</WordLabel>)}</div> : <PrintedNote size="caption">No clues selected yet.</PrintedNote>}
              </Surface>
            </aside>
          </div>

          <BodyClueSheet
            open={sheet === 'body'}
            regions={bodyRegions}
            openRegion={draft.openRegion ?? bodyRegions[0]?.id ?? ''}
            selected={draft.selectedCues}
            onRegionChange={(openRegion) => updateDraft((current) => ({ ...current, openRegion }))}
            onSelectedChange={(selectedCues) => updateDraft((current) => ({ ...current, selectedCues, bodyClear: false, bodyTool: undefined }))}
            onClear={() => {
              clearWithUndo((current) => ({ ...current, selectedCues: {}, bodyClear: false, bodyTool: undefined }), 'Body clues cleared.');
              setSheet(null);
            }}
            onOpenFull={() => openReference('/feelings/body-cues')}
            onNothingClear={() => {
              updateDraft((current) => ({ ...current, selectedCues: {}, bodyClear: true, bodyTool: undefined }));
              setSheet(null);
            }}
            onClose={() => setSheet(null)}
          />
          <FeelingShapeSheet
            open={sheet === 'shape'}
            shape={draft.shape}
            overallMood={draft.overallMood}
            onChange={(shape) => updateDraft((current) => ({ ...current, shape }))}
            onOverallChange={(mood) => updateDraft((current) => ({
              ...current,
              shape: shapeWithJournalMood(current.shape, mood),
              overallMood: mood?.kind === 'mixed' || mood?.kind === 'unsure' ? mood.kind : undefined,
            }))}
            onClose={() => setSheet(null)}
          />
        </PageFrameDisplay>
      ) : null}

      {draft.stage === 3 ? (
        <PageFrameDisplay as="section" ref={displayRef} className={`${styles.stage} ${styles.stageWords}`} aria-labelledby="alex-stage-three">
          {storageNotice}
          <header className={styles.stageHeader}>
            {progress}
            <FieldCaption className={styles.stageCaption}>3 of 5 · Words</FieldCaption>
            <PageHeading purpose="step" tabIndex={-1} id="alex-stage-three">Possible words</PageHeading>
            <PrintedNote>Slide to choose intensity; zero clears.</PrintedNote>
          </header>
          <div className={styles.wordWorkspace}>
            <div className={styles.wordMain}>
              <div className={styles.wordToolbar}>
                <SearchField label="Search feelings and other emotion words" value={wordQuery} placeholder="Search words" onChange={(event) => setWordQuery(event.target.value)} />
                <div className={styles.segmented} role="radiogroup" aria-label="Word view">
                  {([['matches', 'Matches'], ['all', 'All words'], ['mine', 'My words']] as const).map(([value, label]) => (
                    <Action key={value} type="button" role="radio" aria-checked={wordFilter === value} tabIndex={wordFilter === value ? 0 : -1} onKeyDown={(event) => {
                      const values: WordFilter[] = ['matches', 'all', 'mine'];
                      const index = values.indexOf(value);
                      const next = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? (index + 1) % 3
                        : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? (index + 2) % 3
                          : event.key === 'Home' ? 0 : event.key === 'End' ? 2 : null;
                      if (next === null) return;
                      event.preventDefault(); setWordFilter(values[next]!, true);
                      (event.currentTarget.parentElement?.children[next] as HTMLButtonElement)?.focus();
                    }} onClick={() => setWordFilter(value, true)}>{label}</Action>
                  ))}
                </div>
              </div>

              {dismissedTerms.length ? <Action type="button" className={styles.textButton} onClick={() => setSheet('dismissed')}>Show dismissed words ({dismissedTerms.length})</Action> : null}
              {otherWordItems.length ? (
                <Disclosure className={styles.otherWords} open={otherWordsOpen} onToggle={(event) => {
                  const open = event.currentTarget.open;
                  if (open !== otherWordsOpen) updateDraft((current) => ({ ...current, otherWordsOpen: open }));
                }}>
                  <DisclosureTrigger variant="row">Other words</DisclosureTrigger>
                  {otherWordsOpen ? <MagnetBoard
                    className={styles.wordBoard}
                    items={otherWordItems}
                    playMode={otherWordPlayMode}
                    onPlayModeChange={setOtherWordPlayMode}
                    storageKey={`alexithymia-other-words:${normalizedWordQuery ? 'search' : wordFilter}`}
                    ariaLabel="Other word choices"
                  /> : null}
                </Disclosure>
              ) : null}
              {visibleWordItems.length ? (
                <MagnetBoard
                  className={styles.wordBoard}
                  items={visibleWordItems}
                  playMode={wordPlayMode}
                  onPlayModeChange={setWordPlayMode}
                  storageKey={`alexithymia-compact-words:${normalizedWordQuery ? 'search' : wordFilter}`}
                  ariaLabel="Possible words"
                />
              ) : !otherWordItems.length && !partialWordItems.length ? (
                <PrintedNote size="caption">{emptyWordsMessage}</PrintedNote>
              ) : null}

              {normalizedWordQuery && !exactSearchTerm ? (
                <Action type="button" className={styles.customWordButton} onClick={useCustomWord}>Use “{wordQuery.trim()}” as my word</Action>
              ) : null}

              {partialWordItems.length ? (
                <Surface as="section" material="printedSection" className={styles.partialWords} aria-labelledby="partial-words-title">
                  <header><SectionHeading purpose="group" id="partial-words-title">More words to consider</SectionHeading><PrintedNote size="caption">These words fit some clues, but the app cannot compare every clue you chose.</PrintedNote></header>
                  <MagnetBoard
                    className={styles.wordBoard}
                    items={partialWordItems}
                    playMode={partialPlayMode}
                    onPlayModeChange={setPartialPlayMode}
                    storageKey="alexithymia-compact-partial-words"
                    ariaLabel="Words that cannot be compared with every clue"
                  />
                </Surface>
              ) : null}
            </div>

            <aside className={styles.wordSidebar} aria-label="Your word choices">
              <Surface as="section" material="printedSection" className={styles.wordTray} aria-label="Your current words">
                <SectionHeading purpose="group">Your words</SectionHeading>
                {selectedTerms.length || draft.noWordYet ? <div>{selectedTerms.map((term) => {
                  const rating = draft.feelingIntensities?.[term.id];
                  const caption = draft.decisions[term.id] === 'maybe' ? 'Maybe' : rating === undefined ? '' : formatIntensityRating(rating);
                  return <WordLabel key={term.id}>{term.label}{caption ? <PrintedNote as="small" size="caption">{caption}</PrintedNote> : null}</WordLabel>;
                })}{draft.noWordYet ? <WordLabel>No word yet</WordLabel> : null}</div> : <PrintedNote size="caption">No words selected yet.</PrintedNote>}
              </Surface>
              {selectedTerms.length ? <Action type="button" className={styles.textButton} onClick={() => clearWithUndo((current) => ({
                ...current, decisions: Object.fromEntries(Object.entries(current.decisions).filter(([, decision]) => decision === 'not-this-time')),
                termOrder: [], feelingIntensities: {}, noWordYet: false,
              }), 'Selected words cleared.')}>Clear selected words</Action> : null}
              <PrintedNote size="caption" role="status">{status}</PrintedNote>
            </aside>
          </div>
        </PageFrameDisplay>
      ) : null}

      {draft.stage === 4 ? (
        <PageFrameDisplay as="section" ref={displayRef} className={`${styles.stage} ${styles.stageNeeds}`} aria-labelledby="alex-stage-four">
          {storageNotice}
          {undo ? <UndoNotice onUndo={undoChange}>{undo.message}</UndoNotice> : null}
          <header className={styles.stageHeader}>
            {progress}
            <FieldCaption className={styles.stageCaption}>4 of 5 · Needs</FieldCaption>
            <PageHeading purpose="step" tabIndex={-1} id="alex-stage-four">What matters to you here?</PageHeading>
            <PrintedNote>Choose any Needs that fit. You can add others or skip this step.</PrintedNote>
          </header>
          <div className={styles.needWorkspace}>
            <div className={styles.needMain}>
              <Surface as="section" material="printedSection" className={styles.selectionSection} aria-labelledby="possible-needs-title">
                <header><div><SectionHeading id="possible-needs-title">Possible Needs</SectionHeading><PrintedNote size="caption">From the Feelings you marked Fits. You decide which Needs matter here.</PrintedNote></div><Action type="button" className={styles.smallAction} onClick={() => setSheet('needs')}>Add Needs</Action></header>
                {suggestedNeedItems.length ? <MagnetBoard
                  mount="embedded"
                  items={suggestedNeedItems}
                  playMode={suggestedNeedPlayMode}
                  onPlayModeChange={setSuggestedNeedPlayMode}
                  storageKey="alexithymia-suggested-needs"
                  ariaLabel="Possible Needs from your Feelings"
                /> : <PrintedNote size="caption">No Need suggestions from these choices. You can still browse all Needs.</PrintedNote>}
              </Surface>
              {observationNeeds.length ? (
                <Surface material="printedSection" className={styles.wordsAlreadyUsed} aria-label="Needs from your observation"><FieldCaption>{draft.observationSuggestions ? observationSource : 'Words you already used'}</FieldCaption>{observationNeeds.map((need) => <Action key={need.slug} type="button" aria-label={`Add ${need.title}`} onClick={() => toggleNeed(need.slug)}>{need.title}<span aria-hidden="true">+</span></Action>)}</Surface>
              ) : null}
            </div>
            <aside className={styles.needSidebar} aria-label="Your Need choices">
              <Surface as="section" material="printedSection" className={styles.selectionSection} aria-labelledby="chosen-needs-title">
                <header><SectionHeading id="chosen-needs-title">Your Needs</SectionHeading><Readout aria-live="polite" active={draft.selectedNeeds.length>0}>{draft.selectedNeeds.length} selected</Readout></header>
                {draft.selectedNeeds.length ? <>
                  <ul className={styles.chosenNeedList}>
                    {draft.selectedNeeds.flatMap((slug) => {
                      const need = needsBySlug.get(slug);
                      return need ? <PrintedRow as="li" key={slug}><span>{need.title}</span><Action type="button" material="key" size="icon" className={styles.iconButton} aria-label={`Remove ${need.title}`} onClick={() => toggleNeed(slug)}><LineIcon name="close" /></Action></PrintedRow> : [];
                    })}
                  </ul>
                  <Action type="button" className={styles.textButton} onClick={() => clearWithUndo((current) => ({ ...current, selectedNeeds: [] }), 'Selected Needs cleared.')}>Clear selected Needs</Action>
                </> : <PrintedNote size="caption">No Needs selected.</PrintedNote>}
              </Surface>
            </aside>
          </div>
        </PageFrameDisplay>
      ) : null}

      {draft.stage === 5 ? (
        <PageFrameDisplay as="section" ref={displayRef} className={`${styles.stage} ${styles.stageReview}`} aria-labelledby="alex-stage-five">
          {storageNotice}
          {undo ? <UndoNotice onUndo={undoChange}>{undo.message}</UndoNotice> : null}
          <header className={styles.stageHeader}>
            {progress}
            <FieldCaption className={styles.stageCaption}>5 of 5 · Your words</FieldCaption>
            <PageHeading purpose="step" tabIndex={-1} id="alex-stage-five">Your check-in</PageHeading>
            <PrintedNote>Review your choices, then put them into your words.</PrintedNote>
          </header>
          <div className={styles.reviewWorkspace}>
            <div className={styles.reviewSelections}>
              <Surface as="section" material="printedSection" className={styles.selectionSection} aria-labelledby="selected-feelings-title">
                <header><SectionHeading id="selected-feelings-title">Your feeling words</SectionHeading><Action type="button" className={styles.editChoiceButton} onClick={() => goToStage(3)}>Edit feelings</Action></header>
                {selectedTerms.length ? (
                  <MagnetBoard
                    className={styles.recapBoard}
                    items={selectedWordItems}
                    playMode={selectedWordPlayMode}
                    onPlayModeChange={setSelectedWordPlayMode}
                    storageKey="alexithymia-selected-words"
                    ariaLabel="Selected feeling words; show descriptions"
                  />
                ) : draft.noWordYet ? <PrintedNote className={styles.noWordSelection}>I’m not sure what I feel yet.</PrintedNote> : <PrintedNote size="caption">No words selected.</PrintedNote>}
              </Surface>

              <Surface as="section" material="printedSection" className={styles.selectionSection} aria-labelledby="selected-needs-title">
                <header><SectionHeading id="selected-needs-title">Your Needs</SectionHeading><Action type="button" className={styles.editChoiceButton} onClick={() => goToStage(4)}>Edit Needs</Action></header>
                {draft.selectedNeeds.length ? (
                  <MagnetBoard
                    className={styles.recapBoard}
                    items={selectedNeedItems}
                    playMode={needPlayMode}
                    onPlayModeChange={setNeedPlayMode}
                    storageKey="alexithymia-selected-needs"
                    ariaLabel="Selected Needs; open ways to support a Need"
                  />
                ) : <PrintedNote size="caption">No Needs selected. You can continue without choosing one.</PrintedNote>}
              </Surface>
            </div>

            <div className={styles.reviewOutcome}>
              <Surface as="section" material="printedSection" className={styles.composer} aria-labelledby="composer-title">
                <header><SectionHeading id="composer-title">Put it into your words</SectionHeading><PrintedNote size="caption">Start with the words you chose, then edit the sentence however you want.</PrintedNote></header>
                <Action type="button" className={styles.buildButton} onClick={() => buildSentence()}>{draft.statement.trim() ? 'Update draft' : 'Build sentence'}</Action>
                <label>
                  <span className="visually-hidden">Your statement</span>
                  <WritingField rows={6} value={draft.statement} placeholder="Your words will appear here." onChange={(event) => { const statement=event.currentTarget.value; updateDraft((current) => ({ ...current, statement, statementEdited: true, statementBasis: supportStatementBasis(current) })); }} />
                </label>
                <div className={styles.composerActions}>
                  <Action type="button" onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(draft.statement);
                      setStatus('Statement copied.');
                    } catch {
                      setStatus('Copy was unavailable. Select the statement to copy it.');
                    }
                  }} disabled={!draft.statement.trim()}><LineIcon name="copy" /><span>Copy</span></Action>
                  <Action type="button" onClick={toggleReadAloud} disabled={!reading && !draft.statement.trim()}>{reading ? <LineIcon name="stop" /> : <LineIcon name="speak" />}<span>{reading ? 'Stop reading' : 'Read aloud'}</span></Action>
                  <Action type="button" onClick={() => resetCheckIn()}><LineIcon name="reset" /><span>Start over</span></Action>
                </div>
                {draft.statementEdited && draft.statementBasis && draft.statementBasis !== supportStatementBasis(draft) ? <Notice tone="warning">Your choices changed. Your wording is kept; you can update the draft or keep your own statement.</Notice> : null}
                <PrintedNote size="caption" className={styles.helperLink}>Journal opens a draft for you to review and save.</PrintedNote>
                {journalConflict ? <Action type="button" intent="primary" className={styles.primaryButton} onClick={() => openReference('/inventory/journal?compose=new')}>Open unfinished Journal</Action> : null}
                <PrintedNote size="caption" role="status">{status}</PrintedNote>
                </Surface>
              <Notice tone="success">These are the words that fit for this moment. You can change them whenever more becomes clear.</Notice>
            </div>
          </div>


        </PageFrameDisplay>
      ) : null}
      <PageFrameBar as="footer" className={styles.workflowKeys}>
        {draft.stage === 3 && undo ? <UndoNotice className={styles.wordUndo} onUndo={undoChange}>{undo.message}</UndoNotice> : null}
        <Action type="button" material="key" size="icon" aria-label="Back" onClick={back}><LineIcon name="back" /></Action>
        {(draft.stage === 1 || draft.stage === 4) && <Action type="button" material="key" onMouseDown={draft.stage === 1 ? keepTextareaFocus : undefined} onClick={advance}>Skip</Action>}
        {draft.stage === 3 && <Readout variant="compact" className={styles.selectedCount} aria-live="polite" active={selectedTerms.length>0}>{selectedTerms.length} {selectedTerms.length === 1 ? 'word' : 'words'} selected</Readout>}
        <Action type="button" material="key" intent="primary" className={styles.forwardKey} aria-label={advanceLabel} disabled={advanceDisabled} onMouseDown={draft.stage === 1 ? keepTextareaFocus : undefined} onClick={advance}><span>{advanceLabel}</span><LineIcon name="forward" /></Action>
      </PageFrameBar>
          <CandidateSheet
            previewOnly={draft.stage !== 3}
            onOpenReference={openReference}
            term={sheet === 'candidate' ? activeTerm : null}
            score={activeScore}
            decision={activeTerm ? draft.decisions[activeTerm.id] : undefined}
            intensity={activeTerm ? draft.feelingIntensities?.[activeTerm.id] : undefined}
            cueLabels={cueLabels}
            observationSource={draft.stage === 3 && activeTerm && observationTermIds.has(activeTerm.id) ? observationSource : undefined}
            onClear={() => { if (activeTerm) clearTerm(activeTerm); }}
            onDecision={(decision, intensity) => {
              if (decision === 'not-this-time' && activeTerm) { dismissTerm(activeTerm); return; }
              if (activeTerm) decideTerm(activeTerm, decision, intensity);
              setStatus(decision === 'not-this-time'
                ? 'Marked “Not this time” for this check-in.'
                : `${activeTerm?.label ?? 'Word'} added to Your words${intensity === undefined ? '' : ` · intensity ${intensity}/10`}.`);
            }}
            onClose={() => setSheet(null)}
          />
          <SupportSheet open={sheet === 'dismissed'} title="Dismissed words" titleId="alex-dismissed-title" onClose={() => setSheet(null)}>
            {!dismissedTerms.length ? <PrintedNote>All dismissed words restored.</PrintedNote> : null}
            <ul className={styles.dismissedWords}>{dismissedTerms.map((term) => <PrintedRow as="li" key={term.id}>
              <span>{term.label}<PrintedNote as="small" size="caption">{term.roleLabel}</PrintedNote></span>
              <Action type="button" className={styles.smallAction} aria-label={`Restore ${term.label}`} onClick={(event) => {
                const dialog = event.currentTarget.closest('[role="dialog"]');
                clearTerm(term);
                requestAnimationFrame(() => dialog?.querySelector<HTMLButtonElement>('button[aria-label^="Restore "], button[aria-label="Close Dismissed words"]')?.focus());
              }}>Restore</Action>
            </PrintedRow>)}</ul>
          </SupportSheet>
          <NeedCatalogSheet
            open={sheet === 'needs'}
            query={needQuery}
            selected={draft.selectedNeeds}
            playMode={needPlayMode}
            onQueryChange={setNeedQuery}
            onSelectedChange={(selectedNeeds) => updateDraft((current) => ({ ...current, selectedNeeds }))}
            onPlayModeChange={setNeedPlayMode}
            onClear={() => {
              clearWithUndo((current) => ({ ...current, selectedNeeds: [] }), 'Selected Needs cleared.');
              setSheet(null);
            }}
            onClose={() => setSheet(null)}
          />
      <OverlayShell open={sheet === 'observation'} variant="dialog" title="Writing tips" titleId="alex-observation-help" onClose={() => setSheet(null)} closeInitialFocus>
        <div className={styles.observationHelp}>
          <PrintedNote>Describe a visible action or the words you heard. Your own feelings can stay in the text too.</PrintedNote>
          <PrintedNote><strong>For example:</strong> “They closed the laptop.”</PrintedNote>
          <Surface material="printedSection" className={styles.observationReference}>
            <TextRouteLink to="/observations" aria-describedby="alex-observation-reference-note" onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              event.preventDefault();
              openReference('/observations');
            }}>Observations guide</TextRouteLink>
            <PrintedNote as="small" size="caption" id="alex-observation-reference-note">Leaves check-in</PrintedNote>
          </Surface>
        </div>
      </OverlayShell>
      <SupportSheet open={sheet === 'need-preview'} title={needsBySlug.get(previewNeed ?? '')?.title ?? 'Need'} titleId="alex-need-preview" onClose={() => setSheet(null)}>
        <PrintedNote>{needsBySlug.get(previewNeed ?? '')?.summary}</PrintedNote>
        <PrintedNote size="caption" className={styles.helperLink}>The full Need page has its evidence and ways to support it. You can return to this check-in.</PrintedNote>
        <Action type="button" className={styles.textButton} onClick={() => openReference(`/needs/${previewNeed}`)}>Open full Need page</Action>
      </SupportSheet>
      <SupportSheet open={sheet === 'replace-statement'} title="Replace your edited wording?" titleId="alex-replace-statement" onClose={() => setSheet(null)}>
        <PrintedNote>Your wording is kept unless you choose to replace it with this draft.</PrintedNote>
        <blockquote>{statementFromDraft(draft)}</blockquote>
        <Surface material="printedSection" className={styles.sheetFooterSplit}>
          <Action type="button" className={styles.textButton} onClick={() => setSheet(null)}>Keep my wording</Action>
          <Action type="button" intent="primary" className={styles.primaryButton} onClick={() => buildSentence(true)}>Replace with this draft</Action>
        </Surface>
      </SupportSheet>
    </PageFrame>
  );
}
