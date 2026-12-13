import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { PrintedNote, CatalogMagnet, MagnetRow, PageHeading, SectionHeading, Action, ActionLink, InfoAction, SelectField, Surface, Notice, ReferenceLink, DisclosureTrigger, Disclosure, CheckStatusRow, RadioChoice, UndoNotice, ExpandAction, FieldCaption, PrintedRow } from '../../ui';

import { DisclosureRow } from '../../components/disclosure/DisclosureRow';
import { OverlayShell } from '../../components/overlays/OverlayShell';
import observationGuide from '../../data/observationGuide.json';
import { analyzeObservation, suggestionBasisSummary } from '../../domain/observationInference';
import type { ObservationDraft } from '../../persistence/workflowDrafts';
import type { AlexithymiaDraft } from '../../persistence/workflowDrafts';
import {
  CheckInDraftConflict,
  JournalDraftConflict,
  clearObservationDraft,
  readObservationDraft,
  writeObservationDraft,
  readAlexithymiaDraft,
  writeAlexithymiaDraftAgainst,
  readJournalDraft,
  writeJournalDraftAgainst,
} from '../../persistence/workflowDrafts';
import { checkInWithObservation, journalDraftFromCheckIn } from '../alexithymia/checkInDraft';
import { checkInVisit, useCheckInReturnContext, type CheckInLocationState } from '../alexithymia/checkInNavigation';
import { AnnotatedObservationEditor } from './AnnotatedObservationEditor';
import styles from './ObservationsPage.module.css';

const EXAMPLE = "Last Thursday, two days after my partner and I had agreed to have dinner together at home at 7 p.m., I arrived back at the apartment at 6:50 p.m. and started setting the table. At 7:15 p.m. my partner was not home yet, and at 7:20 p.m. I saw a message on my phone sent at 6:55 p.m. that said, 'I decided to stay late at work and will eat here tonight.'";

type GuideBlock =
  | { type: 'paragraph'; text: string }
  | { type: 'examples'; items: Array<{ evaluation: string; observation: string }> };
type GuideSection = { id: string; title: string; content: GuideBlock[] };
type GuideSource = { id: string; authors: string; citation: string; url: string };
type GuideData = {
  overview: { title: string; paragraphs: string[] };
  intro: { title: string; paragraphs: string[] };
  sections: GuideSection[];
  sources: GuideSource[];
};

const slotDefinitions = [
  { id: 'time', label: 'When?' },
  { id: 'context', label: 'Where or with whom?' },
  { id: 'sensory', label: 'What did you see or hear?' },
  { id: 'measure', label: 'Number or exact words' },
] as const;

const guide = observationGuide as unknown as GuideData;
const practicePairs = guide.sections.find(section => section.id === 'examples')?.content
  .find(block => block.type === 'examples')?.items;
const practiceExample = practicePairs?.[1];

function focusGuideSource(sourceId: string, block: ScrollLogicalPosition = 'nearest') {
  const source = document.getElementById(sourceId);
  source?.focus({ preventScroll: true });
  source?.scrollIntoView({ block });
}

export function GuideText({ text, onReference }: { text: string; onReference?:(id:string, link:HTMLAnchorElement)=>void }) {
  return text.split(/(\[\d+(?:,\d+)*\])/g).map((part, index) => {
    const match = /^\[(\d+(?:,\d+)*)\]$/.exec(part);
    const numbers = match?.[1];
    if (!numbers) return part;
    return <span key={index} className={styles.guideCitations}>{numbers.split(',').map((number) => {
      const source = guide.sources[Number(number) - 1];
      if (!source) throw new Error(`Unknown Observation guide reference: ${number}`);
      return <ReferenceLink numbered key={number} href={`#observation-guide-source-${source.id}`} onClick={onReference ? event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();onReference(`observation-guide-source-${source.id}`,event.currentTarget);} : undefined} aria-label={`Reference ${number}: ${source.authors}`}>[{number}]</ReferenceLink>;
    })}</span>;
  });
}

export function GuideContent({ blocks, onReference }: { blocks: GuideBlock[]; onReference?:(id:string, link:HTMLAnchorElement)=>void }) {
  return blocks.map((block, blockIndex) => {
    if (block.type === 'paragraph') return <PrintedNote size="body" key={blockIndex}><GuideText text={block.text} onReference={onReference} /></PrintedNote>;
    return <div key={blockIndex} className={styles.guideExamples}>{block.items.map((item, itemIndex) => <Surface as="article" material="printedSection" key={itemIndex}><PrintedNote><strong>Starting wording:</strong> {item.evaluation}</PrintedNote><PrintedNote><strong>Added event detail:</strong> {item.observation}</PrintedNote></Surface>)}</div>;
  });
}

export function ObservationHelpContent({ topic }: { topic: string }) {
  if (topic === 'why') return <>
    {guide.overview.paragraphs.map(paragraph => <PrintedNote key={paragraph}>{paragraph}</PrintedNote>)}
    <PrintedNote>Once you recognize a need, you can explore ways to tend to it and keep the strategies you want to try in your bag.</PrintedNote>
  </>;
  if (topic === 'slots') return <PrintedNote>These are optional prompts. A filled dot marks wording the tool recognized. It can miss details or highlight something you meant differently.</PrintedNote>;
  if (topic === 'time') return <><PrintedNote>Add a day, date, or general time so the moment is easier to place.</PrintedNote><PrintedNote><strong>For example:</strong> Yesterday at 3 p.m. · On Monday around noon.</PrintedNote></>;
  if (topic === 'context') return <><PrintedNote>Name the place or people if that helps someone picture the moment.</PrintedNote><PrintedNote><strong>For example:</strong> In the conference room with Alex · With my kids in the kitchen.</PrintedNote></>;
  if (topic === 'sensory') return <><PrintedNote>Describe a visible action or the words you heard. Your own feelings can stay in the text too.</PrintedNote><PrintedNote><strong>For example:</strong> They closed the laptop. · I heard “Please wrap this up.”</PrintedNote></>;
  if (topic === 'measure') return <><PrintedNote>A number, duration, or exact quote can make the moment easier to revisit. This detail is optional.</PrintedNote><PrintedNote><strong>For example:</strong> They called three times. · She said “I’ll handle it tomorrow.”</PrintedNote></>;
  if (topic === 'matching') return <>
    <PrintedNote>Matching runs on this device. It looks for words and phrases in your writing and compares them with the catalog.</PrintedNote>
    <PrintedNote>It can miss context, including who said or felt something. When it finds little to go on, it offers general starting words. You decide what fits.</PrintedNote>
  </>;
  return <>
    <PrintedNote>Practice separating what you saw or heard from what you think it meant. You can write about both.</PrintedNote>
    <PrintedNote>What did someone say or do that led you to your interpretation? Try describing that moment alongside what you thought or felt.</PrintedNote>
    <PrintedNote>Use the details you remember. Estimates are fine. You can describe harm directly.</PrintedNote>
  </>;
}

function entityTypeLabel(entityType: 'feeling' | 'need' | 'fauxFeeling') {
  if (entityType === 'feeling') return 'Feeling';
  if (entityType === 'need') return 'Need';
  return 'Faux Feeling';
}

export function ObservationsPage() {
  const navigate = useNavigate();
  const checkInContext = useCheckInReturnContext();
  const [checkInAtEntry] = useState(readAlexithymiaDraft);
  const expectedCheckIn = useRef(checkInAtEntry);
  const updatingCheckIn = Boolean(checkInContext?.id && checkInAtEntry?.checkInId === checkInContext.id);
  const [initialDraft] = useState(readObservationDraft);
  const [text, setText] = useState(initialDraft?.text ?? '');
  const [highlights, setHighlights] = useState(true);
  const [showSuggestions, setShowSuggestions] = useState(initialDraft?.showSuggestions ?? false);
  const [showExample, setShowExample] = useState(initialDraft?.showExample ?? false);
  const [feelingsMode, setFeelingsMode] = useState<'unmet' | 'met'>(initialDraft?.feelingsMode ?? 'unmet');
  const [undo, setUndo] = useState<{ draft: ObservationDraft; message: string } | null>(null);
  const [helpTopic, setHelpTopic] = useState<string | null>(null);
  const [detailsOpen, setDetailsOpen] = useState(() => window.matchMedia('(min-width: 900px)').matches);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideSection, setGuideSection] = useState(guide.sections[0]?.id ?? 'methods');
  const [citation, setCitation] = useState<{ source: string; topic: string; index: number } | null>(null);
  const pendingSourceRef = useRef<string | null>(null);
  const [handoffConflict, setHandoffConflict] = useState<{ checkIn: AlexithymiaDraft } | 'journal' | null>(null);
  const [storageError, setStorageError] = useState('');
  const [draftError, setDraftError] = useState('');
  const draftRef = useRef<ObservationDraft>({ text, feelingsMode, showSuggestions, showExample });
  draftRef.current = { text, feelingsMode, showSuggestions, showExample };

  const activeGuideSection = guide.sections.find((entry) => entry.id === guideSection) ?? guide.sections[0];

  useEffect(() => {
    if (!guideOpen || guideSection !== 'references' || !pendingSourceRef.current) return;
    const targetId = pendingSourceRef.current;
    pendingSourceRef.current = null;
    const frame = window.requestAnimationFrame(() => {
      focusGuideSource(targetId);
    });
    return () => window.cancelAnimationFrame(frame);
  }, [guideOpen, guideSection]);

  function openGuideSource(sourceId: string, link: HTMLAnchorElement) {
    const index = Array.from(document.querySelectorAll('#observation-guide a[data-reference-numbered]')).indexOf(link);
    setCitation({ source: sourceId, topic: guideSection, index });
    if(guideSection==='references') {
      pendingSourceRef.current=null;
      window.requestAnimationFrame(()=>focusGuideSource(sourceId));
    } else { pendingSourceRef.current=sourceId; setGuideSection('references'); }
  }

  const canLoad = Boolean(text.trim());
  const resultsOpen = showSuggestions && canLoad;
  const highlightToggle = typeof CSS !== 'undefined' && CSS.highlights && typeof Highlight !== 'undefined' && (
    <Action material="text" className={styles.toggle} onClick={() => setHighlights(value => !value)}>
      {highlights ? 'Hide highlights' : 'Show highlights'}
    </Action>
  );
  const analysis = useMemo(() => analyzeObservation(text, feelingsMode, { includeSuggestions: resultsOpen }), [feelingsMode, resultsOpen, text]);
  const hasSuggestions = analysis.suggestions.feelings.length > 0 || analysis.suggestions.needs.length > 0;
  const detectedEntities = useMemo(() => {
    const unique = new Map<string, (typeof analysis.entities)[number]>();
    analysis.entities.forEach((entity) => unique.set(`${entity.entityType}:${entity.slug}`, entity));
    return [...unique.values()];
  }, [analysis.entities]);
  const evidenceText = useMemo(() => {
    const annotationById = new Map(analysis.annotations.map((annotation) => [annotation.id, annotation]));
    const selected = [...analysis.suggestions.needs, ...analysis.suggestions.feelings]
      .flatMap((suggestion) => suggestion.evidence)
      .filter((evidence) => evidence.kind !== 'eventFamily')
      .map((evidence) => annotationById.get(evidence.annotationId)?.text.trim())
      .filter((entry): entry is string => Boolean(entry));
    return [...new Set(selected)].slice(0, 4);
  }, [analysis.annotations, analysis.suggestions]);
  const eventEvidence = useMemo(() => {
    const selectedFamilyIds = new Set(
      [...analysis.suggestions.needs, ...analysis.suggestions.feelings]
        .flatMap((suggestion) => suggestion.evidence)
        .filter((evidence) => evidence.kind === 'eventFamily')
        .map((evidence) => evidence.evidenceId),
    );
    const unique = new Map<string, { id: string; explanation: string }>();
    analysis.annotations.forEach((annotation) => annotation.evidence.forEach((evidence) => {
      if (evidence.kind === 'eventFamily' && selectedFamilyIds.has(evidence.familyId)) {
        unique.set(evidence.familyId, { id: evidence.familyId, explanation: evidence.explanation });
      }
    }));
    return [...unique.values()];
  }, [analysis.annotations, analysis.suggestions]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try { writeObservationDraft(draftRef.current); setDraftError(''); }
      catch { setDraftError('Your observation could not be saved on this device. Keep this page open and check available storage.'); }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [feelingsMode, showExample, showSuggestions, text]);

  useEffect(() => {
    const flush = () => {
      try { writeObservationDraft(draftRef.current); } catch { /* Restricted storage contexts remain usable. */ }
    };
    const flushWhenHidden = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', flushWhenHidden);
    return () => {
      flush();
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', flushWhenHidden);
    };
  }, []);

  const undoReplacement = () => {
    if (!undo) return;
    const previous = undo.draft;
    setText(previous.text);
    setFeelingsMode(previous.feelingsMode);
    setShowSuggestions(previous.showSuggestions);
    setShowExample(previous.showExample);
    setUndo(null);
    window.requestAnimationFrame(focusEditorAtEnd);
  };

  const clear = () => {
    if (text) setUndo({ draft: draftRef.current, message: 'Observation cleared.' });
    draftRef.current = { text: '', feelingsMode: 'unmet', showSuggestions: false, showExample: false };
    try { clearObservationDraft(); } catch { /* The cleared editor still remains cleared in memory. */ }
    setText('');
    setFeelingsMode('unmet');
    setShowSuggestions(false);
    setShowExample(false);
  };

  function focusEditorAtEnd() {
    const editor = document.getElementById('observation-text');
    if (!(editor instanceof HTMLElement)) return;
    editor.focus();
    const selection = window.getSelection();
    if (!selection) return;
    const range = document.createRange();
    range.selectNodeContents(editor);
    range.collapse(false);
    selection.removeAllRanges();
    selection.addRange(range);
  }

  const reviseObservation = () => {
    setShowSuggestions(false);
    focusEditorAtEnd();
  };

  const updateText = (nextText: string) => {
    setUndo(null);
    setText(nextText);
    if (showSuggestions) setShowSuggestions(false);
  };

  const openCheckIn = (current: AlexithymiaDraft) => {
    try {
      // An older saved draft may predate visit identities. Assign one on its
      // explicit resume so Continue opens its step without another entry screen.
      const next = current.checkInId ? current : { ...current, checkInId: crypto.randomUUID() };
      if (next !== current) writeAlexithymiaDraftAgainst(next, current);
      void navigate('/alexithymia-support', { state: { checkIn: {
        visit: checkInVisit, id: next.checkInId!, stage: next.stage, restoreScroll: true,
      } } satisfies CheckInLocationState });
    } catch { setStorageError('The saved check-in could not be opened. Your observation stays here. Reload this page and try again.'); }
  };
  const transferToCheckIn = (expected: AlexithymiaDraft | null, keepCurrent: boolean) => {
    try {
      writeObservationDraft(draftRef.current);
      const next = checkInWithObservation(text, feelingsMode, keepCurrent && expected ? expected : undefined);
      const saved = writeAlexithymiaDraftAgainst(next, expected);
      expectedCheckIn.current = saved?.data ?? null;
      openCheckIn(next);
    } catch (error) { setStorageError(error instanceof CheckInDraftConflict
      ? 'The saved check-in changed in another tab. Your observation is still here. Reload this page before trying again.'
      : 'The check-in could not be saved on this device. Keep this page open and check available storage.'); }
  };
  const continueCheckIn = () => {
    setStorageError('');
    if (updatingCheckIn) { transferToCheckIn(expectedCheckIn.current, true); return; }
    const current = readAlexithymiaDraft();
    if (current) {
      setHandoffConflict({ checkIn: current });
      return;
    }
    transferToCheckIn(current, true);
  };
  const convertToJournal = () => {
    setStorageError('');
    try {
      if (readJournalDraft()) { setHandoffConflict('journal'); return; }
      writeObservationDraft(draftRef.current);
      if (updatingCheckIn && expectedCheckIn.current) {
        const next = checkInWithObservation(text, feelingsMode, expectedCheckIn.current);
        const saved = writeAlexithymiaDraftAgainst(next, expectedCheckIn.current);
        expectedCheckIn.current = saved?.data ?? null;
        writeJournalDraftAgainst(journalDraftFromCheckIn(next), null);
      } else {
        writeJournalDraftAgainst({
          notes: text.trim(), emotion: '', intensity: 5, feelings: [],
          selectedNeeds: [], tags: '', editingId: null,
        }, null);
      }
      void navigate('/inventory/journal?compose=new');
    } catch (error) { setStorageError(error instanceof CheckInDraftConflict
      ? 'The saved check-in changed in another tab. Your observation is still here. Reload this page before trying again.'
      : error instanceof JournalDraftConflict ? error.message
        : 'The Journal draft could not be saved on this device. Keep this page open and check available storage.'); }
  };

  return (
    <article className={styles.page}>
      <header className={styles.header}>
        <PageHeading>Observations</PageHeading>
        <InfoAction onClick={() => setHelpTopic('basics')} aria-label="Observation basics" />
      </header>

      <Surface as="section" className={styles.editorGrid} material="sheetBody" aria-label="Observation editor">
        <div className={styles.field} data-testid="observation-workspace-main">
          <AnnotatedObservationEditor
            id="observation-text"
            prompt="What did you notice?"
            value={text}
            analysis={analysis}
            highlights={highlights}
            onChange={updateText}
          />
          <span className="visually-hidden" id="observation-hint">Highlights are optional writing cues. They can miss things.</span>
          {text && <div className={styles.actionRow}>
            {resultsOpen
              ? <Action material="key" onClick={reviseObservation} aria-label="Revise observation">Revise</Action>
              : <Action material="key" disabled={!canLoad} onClick={() => {
                  setShowSuggestions(true);
                  window.requestAnimationFrame(() => {
                    const results = document.getElementById('observation-results');
                    results?.focus({ preventScroll: true });
                    results?.scrollIntoView({ block: 'nearest' });
                  });
                }} aria-label="Explore possible feelings and needs">Explore</Action>}
            <Action material="text" onClick={clear} aria-label="Clear observation">Clear</Action>
            {highlightToggle}
          </div>}
          {undo && <UndoNotice onUndo={undoReplacement}>{undo.message}</UndoNotice>}
          {storageError || draftError ? <Notice tone="error">{storageError || draftError}</Notice> : null}
        </div>

        {resultsOpen && <section id="observation-results" tabIndex={-1} aria-label="Suggestions" className={styles.suggestions} data-mode="results">
          {hasSuggestions ? (
            <>
              <SectionHeading className="visually-hidden">Feelings and Needs to explore</SectionHeading>
              {analysis.suggestions.basis === 'exploratory' && <PrintedNote>These are general starting words. You decide what fits.</PrintedNote>}
              <div className={styles.resultPanels}>
                <Surface as="section" material="printedSection" className={styles.resultPanel}>
                  <header>
                    <SectionHeading as="h3">Possible Needs</SectionHeading>
                    <ActionLink material="text" to="/needs" aria-label="Browse all Needs">Browse all</ActionLink>
                  </header>
                  <div data-testid="observation-needs">
                    {analysis.suggestions.needs.length ? <MagnetRow>
                      {analysis.suggestions.needs.map(need => <CatalogMagnet key={need.slug} kind="need" word={need} />)}
                    </MagnetRow> : <PrintedNote>No specific Need suggestions from this wording yet.</PrintedNote>}
                  </div>
                </Surface>
                <Surface as="section" material="printedSection" className={styles.resultPanel}>
                  <header>
                    <SectionHeading as="h3">Possible Feelings</SectionHeading>
                    <ActionLink material="text" to="/feelings" aria-label="Browse all Feelings">Browse all</ActionLink>
                  </header>
                  <div data-testid="observation-feelings" aria-live="polite" aria-atomic="true">
                    {analysis.suggestions.feelings.length ? <MagnetRow>
                      {analysis.suggestions.feelings.map(feeling => <CatalogMagnet key={feeling.slug} kind="feeling" word={feeling} />)}
                    </MagnetRow> : <PrintedNote>No specific Feeling suggestions from this wording yet.</PrintedNote>}
                  </div>
                  <div className={styles.modeControl}>
                    <FieldCaption>If these Needs are</FieldCaption>
                    <div className={styles.modeToggle} role="radiogroup" aria-label="Need status" aria-describedby="observation-mode-help">
                      {(['unmet', 'met'] as const).map(mode => (
                        <RadioChoice key={mode} name="need-status" label={mode === 'met' ? 'Met' : 'Unmet'}
                          checked={feelingsMode === mode} onChange={() => setFeelingsMode(mode)} />
                      ))}
                    </div>
                  </div>
                </Surface>
              </div>
              <DisclosureRow title="Why these?" bodyClassName={styles.basis}>
                <div><PrintedNote>{suggestionBasisSummary(analysis.suggestions, text)}</PrintedNote><InfoAction onClick={() => setHelpTopic('matching')} aria-label="How matching works" /></div>
                <PrintedNote id="observation-mode-help">Met and Unmet change only the suggested Feelings.</PrintedNote>
                {eventEvidence.slice(0, 2).map((entry) => <PrintedNote key={entry.id}>{entry.explanation}</PrintedNote>)}
                {evidenceText.length ? <PrintedNote>Text that contributed: {evidenceText.map((entry) => `“${entry}”`).join(', ')}.</PrintedNote> : null}
              </DisclosureRow>
            </>
          ) : (
            <Surface as="section" material="printedSection" data-testid="observation-no-suggestions">
              <SectionHeading>No matching words</SectionHeading>
              <PrintedNote>Try different wording or browse the catalogs.</PrintedNote>
              <div className={styles.tools}>
                <ActionLink material="text" to="/needs">Browse Needs</ActionLink>
                <ActionLink material="text" to="/feelings">Browse Feelings</ActionLink>
              </div>
            </Surface>
          )}
        </section>}

        <div className={styles.followUp}>
          {canLoad && <div className={styles.handoffActions} role="group" aria-label="Continue writing">
            <Action onClick={continueCheckIn}>{updatingCheckIn ? 'Use in this check-in' : 'Continue with check-in'}</Action>
            <Action material="text" onClick={convertToJournal}>Write directly in Journal</Action>
          </div>}
          <div className={styles.tools}>
            <ExpandAction material="text" onClick={() => setShowExample(open => !open)} aria-expanded={showExample}>Example</ExpandAction>
            <Action material="text" onClick={() => setHelpTopic('why')}>{guide.overview.title}</Action>
            {(resultsOpen || showExample) && <Action material="text" aria-controls="observation-guide" onClick={() => {
              if (guideOpen) focusGuideSource('observation-research-toggle', 'start');
              else setGuideOpen(true);
            }} aria-label="Research &amp; sources">Research</Action>}
          </div>
          {showExample && <Surface material="paper" className={styles.example}>
            {practiceExample && <>
              <PrintedNote><strong>First thought</strong> {practiceExample.evaluation}</PrintedNote>
              <PrintedNote><strong>With the observation</strong> {practiceExample.observation}</PrintedNote>
            </>}
            <DisclosureRow title="Longer example">
              <PrintedNote>“{EXAMPLE}”</PrintedNote>
              <Action onClick={() => {
                setUndo({ draft: draftRef.current, message: 'Example inserted.' });
                setText(EXAMPLE);
                setShowSuggestions(false);
                setShowExample(false);
                window.requestAnimationFrame(focusEditorAtEnd);
              }}>{text ? 'Replace my text with this example' : 'Insert this example'}</Action>
            </DisclosureRow>
          </Surface>}
        </div>

        <div className={styles.recognized}>
          {detectedEntities.length ? (
            <DisclosureRow title={`Recognized words (${detectedEntities.length})`}>
              <MagnetRow>{detectedEntities.map(entity => (
                <CatalogMagnet key={`${entity.entityType}:${entity.slug}`} kind={entity.entityType} word={entity}
                  badge={entityTypeLabel(entity.entityType)}
                  detail={entity.text.toLowerCase() === entity.title.toLowerCase() ? undefined : `“${entity.text}”`} />
              ))}</MagnetRow>
              {detectedEntities.some((entity) => entity.entityType === 'fauxFeeling') ? <PrintedNote className={styles.termHelp}>A Faux Feeling may combine an emotion with an interpretation of what happened. The label does not mean the event was unreal.</PrintedNote> : null}
            </DisclosureRow>
          ) : null}
        </div>

        <aside className={styles.supportRail} aria-label="Observation writing support">
          <Disclosure edge="start" open={detailsOpen} onToggle={event => setDetailsOpen(event.currentTarget.open)}>
            <DisclosureTrigger variant="row"><strong>Observation details</strong></DisclosureTrigger>
            <ObservationHelpContent topic="slots" />
            <div className={styles.slots} role="list" aria-label="Observation slots">
              {slotDefinitions.map((slot) => {
                const satisfied = analysis.slots[slot.id].satisfied;
                return (
                  <CheckStatusRow key={slot.id} complete={satisfied} label={slot.label} onHelp={() => setHelpTopic(slot.id)} />
                );
              })}
            </div>
          </Disclosure>
        </aside>
      </Surface>

      <Disclosure edge="block" id="observation-guide" className={styles.guide} open={guideOpen} onToggle={(event) => {
        setGuideOpen(event.currentTarget.open);
        if (event.currentTarget.open) window.requestAnimationFrame(() => focusGuideSource('observation-research-toggle', 'start'));
      }}>
        <DisclosureTrigger id="observation-research-toggle" variant="row"><strong>Research behind observations</strong></DisclosureTrigger>
        {guideOpen ? <div className={styles.guideCard}>
          <header className={styles.guideIntro}>
            <SectionHeading className="visually-hidden">{guide.intro.title}</SectionHeading>
            {guide.intro.paragraphs.map((paragraph, index) => <PrintedNote size="body" key={index}><GuideText text={paragraph} onReference={openGuideSource} /></PrintedNote>)}
          </header>
          <div className={styles.guideNavigation}>
            <FieldCaption as="label" htmlFor="observation-research-topic">Research topic</FieldCaption>
            <SelectField id="observation-research-topic" className={styles.guideSelect} value={guideSection} onChange={(event) => setGuideSection(event.target.value)}>
              {guide.sections.map((section) => <option key={section.id} value={section.id}>{section.title}</option>)}
            </SelectField>
            <nav className={styles.guideTabs} aria-label="Research topics">
              {guide.sections.map((section) => (
                <Action key={section.id} type="button" aria-pressed={guideSection === section.id} aria-controls="observation-guide-panel" onClick={() => setGuideSection(section.id)}>{section.title}</Action>
              ))}
            </nav>
          </div>
          {activeGuideSection ? <Surface as="section" id="observation-guide-panel" className={styles.guidePanel} material="printedSection" aria-label={activeGuideSection.title}>
            <div className={styles.guidePanelHeading}>
              <SectionHeading as="h3">{activeGuideSection.title}</SectionHeading>
            </div>
            <GuideContent blocks={activeGuideSection.content} onReference={openGuideSource} />
            {activeGuideSection.id === 'references' ? <ol className={styles.guideSources}>
              {guide.sources.map((source, index) => <PrintedRow as="li" targetable key={source.id} id={`observation-guide-source-${source.id}`} tabIndex={-1}>
                <PrintedNote>[{index + 1}] {source.citation}</PrintedNote>
                {citation?.source === `observation-guide-source-${source.id}` && <Action material="text" onClick={() => {
                  setGuideSection(citation.topic);
                  setCitation(null);
                  window.requestAnimationFrame(() => {
                    const link = document.querySelectorAll<HTMLAnchorElement>('#observation-guide a[data-reference-numbered]')[citation.index];
                    link?.focus();
                    link?.scrollIntoView({ block: 'center' });
                  });
                }}>Back to passage</Action>}
                <ReferenceLink href={source.url} target="_blank" rel="noopener noreferrer">{source.url}</ReferenceLink>
              </PrintedRow>)}
            </ol> : null}
          </Surface> : null}
        </div> : null}
      </Disclosure>

      <OverlayShell open={Boolean(handoffConflict)} variant="dialog" title={handoffConflict === 'journal' ? 'Unfinished Journal entry' : 'Unfinished check-in'} onClose={() => setHandoffConflict(null)} closeInitialFocus>
        <div className={styles.handoffDialog}>
          {handoffConflict === 'journal' ? <>
            <PrintedNote>Journal already has an unfinished entry. Your observation stays on this page while you save or clear that entry.</PrintedNote>
            <Action type="button" onClick={() => void navigate('/inventory/journal?compose=new')}>Open unfinished Journal</Action>
          </> : handoffConflict ? <>
            <PrintedNote>A previous check-in is saved{handoffConflict.checkIn.updatedAt ? ` from ${new Date(handoffConflict.checkIn.updatedAt).toLocaleString()}` : ''}. Continue it, or replace its unfinished work with a new check-in using this observation.</PrintedNote>
            {handoffConflict.checkIn.observation ? <PrintedNote as="blockquote" size="body">{handoffConflict.checkIn.observation}</PrintedNote> : null}
            <Action type="button" onClick={() => {
              const current = readAlexithymiaDraft();
              if (current) openCheckIn(current);
              else setHandoffConflict(null);
            }}>Continue saved check-in</Action>
            <Action type="button" onClick={() => transferToCheckIn(handoffConflict.checkIn, false)}>Replace with new check-in</Action>
          </> : null}
          {storageError ? <Notice tone="error">{storageError}</Notice> : null}
        </div>
      </OverlayShell>

      <OverlayShell
        open={Boolean(helpTopic)}
        title={helpTopic === 'why' ? guide.overview.title : slotDefinitions.find((slot) => slot.id === helpTopic)?.label ?? 'Observation help'}
        titleId="observation-help-title"
        onClose={() => setHelpTopic(null)}
        closeInitialFocus
        bodyClassName={styles.dialogBody}
      >
        <div>{helpTopic ? <ObservationHelpContent topic={helpTopic} /> : null}</div>
        {helpTopic === 'basics' && !text && highlightToggle}
      </OverlayShell>
    </article>
  );
}
