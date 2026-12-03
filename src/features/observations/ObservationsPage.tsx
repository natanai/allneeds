import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { PrintedNote, CommandCopy, PageHeading, SectionHeading, Action, ActionLink, InfoAction, SelectField, Surface, Notice, ReferenceLink, DisclosureTrigger, Disclosure, CheckStatusRow, ExpandAction, FieldCaption, PrintedRow } from '../../ui';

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
  { id: 'time', label: 'When?', missing: 'Add a time' },
  { id: 'context', label: 'Where or with whom?', missing: 'Add context' },
  { id: 'sensory', label: 'What did you see or hear?', missing: 'Add a detail' },
  { id: 'measure', label: 'Number or exact words', missing: 'Optional' },
] as const;

const guide = observationGuide as unknown as GuideData;

function focusGuideSource(sourceId: string) {
  const source = document.getElementById(sourceId);
  source?.focus({ preventScroll: true });
  source?.scrollIntoView({ block: 'nearest' });
}

export function GuideText({ text, onReference }: { text: string; onReference?:(id:string)=>void }) {
  return text.split(/(\[\d+(?:,\d+)*\])/g).map((part, index) => {
    const match = /^\[(\d+(?:,\d+)*)\]$/.exec(part);
    const numbers = match?.[1];
    if (!numbers) return part;
    return <span key={index} className={styles.guideCitations}>{numbers.split(',').map((number) => {
      const source = guide.sources[Number(number) - 1];
      if (!source) throw new Error(`Unknown Observation guide reference: ${number}`);
      return <ReferenceLink numbered key={number} href={`#observation-guide-source-${source.id}`} onClick={onReference ? event=>{if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;event.preventDefault();onReference(`observation-guide-source-${source.id}`);} : undefined} aria-label={`Reference ${number}: ${source.authors}`}>[{number}]</ReferenceLink>;
    })}</span>;
  });
}

export function GuideContent({ blocks, onReference }: { blocks: GuideBlock[]; onReference?:(id:string)=>void }) {
  return blocks.map((block, blockIndex) => {
    if (block.type === 'paragraph') return <PrintedNote size="body" key={blockIndex}><GuideText text={block.text} onReference={onReference} /></PrintedNote>;
    return <div key={blockIndex} className={styles.guideExamples}>{block.items.map((item, itemIndex) => <Surface as="article" material="printedSection" key={itemIndex}><PrintedNote><strong>Starting wording:</strong> {item.evaluation}</PrintedNote><PrintedNote><strong>Added event detail:</strong> {item.observation}</PrintedNote></Surface>)}</div>;
  });
}

export function ObservationHelpContent({ topic }: { topic: string }) {
  if (topic === 'slots') return <PrintedNote>Quick Check shows which details the app noticed in your writing. “Found” means a pattern was detected, not that your account is correct or complete. You can keep your feelings and interpretations alongside the concrete details.</PrintedNote>;
  if (topic === 'time') return <><PrintedNote>Add a day, date, or general time so the moment is easier to place.</PrintedNote><PrintedNote><strong>For example:</strong> Yesterday at 3 p.m. · On Monday around noon.</PrintedNote></>;
  if (topic === 'context') return <><PrintedNote>Name the place or people if that helps someone picture the moment.</PrintedNote><PrintedNote><strong>For example:</strong> In the conference room with Alex · With my kids in the kitchen.</PrintedNote></>;
  if (topic === 'sensory') return <><PrintedNote>Describe a visible action or the words you heard. Your own feelings can stay in the text too.</PrintedNote><PrintedNote><strong>For example:</strong> They closed the laptop. · I heard “Please wrap this up.”</PrintedNote></>;
  if (topic === 'measure') return <><PrintedNote>A number, duration, or exact quote can make the moment easier to revisit. This detail is optional.</PrintedNote><PrintedNote><strong>For example:</strong> They called three times. · She said “I’ll handle it tomorrow.”</PrintedNote></>;
  if (topic === 'matching') return <><PrintedNote>This page searches a fixed local vocabulary built from the site's Feelings, Needs, Faux Feelings, and authored Observation relationships. Your text is not sent anywhere.</PrintedNote><PrintedNote>Words you name directly and specific event matches rank highest. Broader keyword relationships can also bring possible Needs into view, and the selected Needs are used to find Feeling words for the Met or Unmet view.</PrintedNote><PrintedNote>If the wording does not strongly match the index, the page still offers broader catalog starting points. These are words to consider, not conclusions about what you feel or need.</PrintedNote></>;
  return <><PrintedNote>An observation is a description of what happened: what someone could see, hear, quote, or count.</PrintedNote><PrintedNote>You can write in your own words. Quick Check only suggests details that may help another person picture the same moment. It does not decide whether your interpretation is true.</PrintedNote></>;
}

function entityRoute(entityType: 'feeling' | 'need' | 'fauxFeeling', slug: string) {
  if (entityType === 'feeling') return `/feelings/${slug}`;
  if (entityType === 'need') return `/needs/${slug}`;
  return `/faux-feelings/${slug}`;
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
  const [showSuggestions, setShowSuggestions] = useState(initialDraft?.showSuggestions ?? false);
  const [showExample, setShowExample] = useState(initialDraft?.showExample ?? false);
  const [feelingsMode, setFeelingsMode] = useState<'unmet' | 'met'>(initialDraft?.feelingsMode ?? 'unmet');
  const [helpTopic, setHelpTopic] = useState<string | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideSection, setGuideSection] = useState(guide.sections[0]?.id ?? 'methods');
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

  function openGuideSource(sourceId:string) {
    if(guideSection==='references') {
      pendingSourceRef.current=null;
      window.requestAnimationFrame(()=>focusGuideSource(sourceId));
    } else { pendingSourceRef.current=sourceId; setGuideSection('references'); }
  }

  const analysis = useMemo(() => analyzeObservation(text, feelingsMode), [feelingsMode, text]);
  const canLoad = Boolean(text.trim());
  const resultsOpen = showSuggestions && canLoad;
  const hasSuggestions = analysis.suggestions.feelings.length > 0 || analysis.suggestions.needs.length > 0;
  const concreteSlotCount = slotDefinitions.filter((slot) => analysis.slots[slot.id].satisfied).length;
  const hasConcreteObservation = concreteSlotCount >= 3
    && (analysis.slots.sensory.satisfied || analysis.slots.measure.satisfied);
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

  const clear = () => {
    draftRef.current = { text: '', feelingsMode: 'unmet', showSuggestions: false, showExample: false };
    try { clearObservationDraft(); } catch { /* The cleared editor still remains cleared in memory. */ }
    setText('');
    setFeelingsMode('unmet');
    setShowSuggestions(false);
    setShowExample(false);
  };

  const focusEditorAtEnd = () => {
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
  };

  const reviseObservation = () => {
    setShowSuggestions(false);
    focusEditorAtEnd();
  };

  const updateText = (nextText: string) => {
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
        <div>
          <PageHeading>Observations</PageHeading>
          <PrintedNote className={styles.intro}>Write what happened in your own words. This page can point out concrete details and offer Feelings and Needs you may want to consider.</PrintedNote>
        </div>
        <InfoAction onClick={() => setHelpTopic('basics')} aria-label="Observation basics" />
      </header>

      <Surface as="section" className={styles.editor} material="sheetBody" aria-label="Observation editor">
        <Surface className={styles.editorCard} material="sheetBody">
          <div className={styles.editorGrid}>
            <div className={styles.field} data-testid="observation-workspace-main">
              <FieldCaption id="observation-text-label" variant="section">What did you notice?</FieldCaption>
              <AnnotatedObservationEditor
                id="observation-text"
                labelledBy="observation-text-label"
                value={text}
                analysis={analysis}
                onChange={updateText}
                placeholder={<><span>• When did it happen?</span><span>• Where were you, and who was there?</span><span>• What did you see or hear?</span><span>• Can you add a number or exact quote?</span></>}
              />

              <section className={styles.suggestions} aria-live="polite" data-mode={resultsOpen ? 'results' : 'editing'}>
                {!resultsOpen ? (
                  <div className={styles.actionRow}>
                    <Action intent="attention" disabled={!canLoad} onClick={() => setShowSuggestions(true)} aria-label="Explore possible feelings and needs">Explore</Action>
                    <Action type="button" material="text" onClick={clear} aria-label="Clear observation">Clear</Action>
                  </div>
                ) : (
                  <>
                    {hasSuggestions ? (
                      <>
                        <header className={styles.resultsHeader}>
                          <div><SectionHeading aria-label="Feelings and Needs to explore">Feelings &amp; Needs</SectionHeading><PrintedNote size="caption" className={styles.resultIntro}>Possibilities to consider — you decide what fits.</PrintedNote></div>
                          <div className={styles.resultActions}><Action type="button"  onClick={reviseObservation} aria-label="Revise observation">Revise</Action><Action type="button" material="text" onClick={clear} aria-label="Clear observation">Clear</Action></div>
                        </header>

                        <div className={styles.resultPanels}>
                          <Surface as="section" material="printedSection" className={styles.resultPanel} data-testid="observation-needs">
                            <SectionHeading as="h3">Needs that may be alive in you</SectionHeading>
                            {analysis.suggestions.needs.length ? <div className={styles.chips}>{analysis.suggestions.needs.map((need) => <ActionLink key={need.slug} to={`/needs/${need.slug}`}>{need.title}</ActionLink>)}</div> : <PrintedNote className={styles.emptySuggestion}>No specific Need suggestions from this wording yet.</PrintedNote>}
                          </Surface>
                          <Surface as="section" material="printedSection" className={styles.resultPanel} data-testid="observation-feelings">
                            <SectionHeading as="h3">Possible Feelings</SectionHeading>
                            {analysis.suggestions.feelings.length ? <div className={styles.chips}>{analysis.suggestions.feelings.map((feeling) => <ActionLink key={feeling.slug} to={`/feelings/${feeling.slug}`}>{feeling.title}</ActionLink>)}</div> : <PrintedNote className={styles.emptySuggestion}>No specific Feeling suggestions from this wording yet.</PrintedNote>}
                            <Surface material="printedSection" className={styles.modeControl}>
                              <FieldCaption>If these Needs are</FieldCaption>
                              <div className={styles.modeToggle} role="radiogroup" aria-label="Need status">
                                <Action type="button" role="radio" aria-checked={feelingsMode === 'unmet'} onClick={() => setFeelingsMode('unmet')}>Unmet</Action>
                                <Action type="button" role="radio" aria-checked={feelingsMode === 'met'} onClick={() => setFeelingsMode('met')}>Met</Action>
                              </div>
                              <PrintedNote size="caption" className={styles.modeHelp}>Changes Feeling possibilities only.</PrintedNote>
                            </Surface>
                          </Surface>
                        </div>
                        <DisclosureRow title="Why these?" description="How these were chosen" bodyClassName={styles.basis}>
                            <div><PrintedNote>{suggestionBasisSummary(analysis.suggestions)}</PrintedNote><InfoAction onClick={() => setHelpTopic('matching')} aria-label="How matching works" /></div>
                            {eventEvidence.slice(0, 2).map((entry) => <PrintedNote key={entry.id}>{entry.explanation}</PrintedNote>)}
                            {evidenceText.length ? <PrintedNote>Text that contributed: {evidenceText.map((entry) => `“${entry}”`).join(', ')}.</PrintedNote> : null}
                        </DisclosureRow>
                      </>
                    ) : (
                      <Surface as="section" material="printedSection" className={styles.noResults} data-testid="observation-no-suggestions">
                        {hasConcreteObservation ? <><SectionHeading>No specific Feeling or Need matches yet</SectionHeading><PrintedNote className={styles.noResultNote}>Your observation already includes useful concrete details. I couldn't connect its wording with specific Feeling or Need possibilities yet.</PrintedNote></> : <><SectionHeading>Not enough information yet</SectionHeading><PrintedNote className={styles.noResultNote}>I couldn't connect this wording with specific Feelings or Needs yet. Add a little more about what happened, who was involved, or what was said.</PrintedNote></>}
                        <div className={styles.noResultActions}><Action type="button"  onClick={reviseObservation}>Add more detail</Action><Action type="button" material="text" onClick={clear} aria-label="Clear observation">Clear</Action></div>
                      </Surface>
                    )}

                    <p className={styles.browse}><ActionLink material="text" to="/feelings">Browse Feelings</ActionLink><span aria-hidden="true">•</span><ActionLink material="text" to="/needs">Browse Needs</ActionLink></p>
                  </>
                )}
              </section>

              {detectedEntities.length ? (
                <DisclosureRow title="Recognized words" description={`${detectedEntities.length} ${detectedEntities.length === 1 ? 'word' : 'words'}`}>
                    <div className={styles.detectedLinks}>{detectedEntities.map((entity) => <ActionLink key={`${entity.entityType}:${entity.slug}`} to={entityRoute(entity.entityType, entity.slug)}><CommandCopy title={entity.text} description={entityTypeLabel(entity.entityType)+' · '+entity.title} /></ActionLink>)}</div>
                    {detectedEntities.some((entity) => entity.entityType === 'fauxFeeling') ? <PrintedNote className={styles.termHelp}>A Faux Feeling may combine an emotion with an interpretation of what happened. The label does not mean the event was unreal.</PrintedNote> : null}
                </DisclosureRow>
              ) : null}
            </div>

            <aside className={styles.supportRail} aria-label="Observation writing support">
              <Surface as="section" className={styles.quickCheck} material="printedSection">
                <div className={styles.slotHeader}>
                  <FieldCaption>Quick Check</FieldCaption>
                  <InfoAction onClick={() => setHelpTopic('slots')} aria-label="How the observation checklist works" />
                </div>
                <div className={styles.slots} role="list" aria-label="Observation slots">
                  {slotDefinitions.map((slot) => {
                    const satisfied = analysis.slots[slot.id].satisfied;
                    return (
                      <CheckStatusRow key={slot.id} complete={satisfied} label={slot.label} description={satisfied ? 'Found' : slot.missing} onHelp={()=>setHelpTopic(slot.id)} />
                    );
                  })}
                </div>
              </Surface>

              <Surface material="printedSection" className={styles.example}>
                <ExpandAction material="command" onClick={() => setShowExample((current) => !current)} aria-expanded={showExample}><CommandCopy purpose="disclosure" title={showExample ? 'Hide example sentence' : 'Show an example sentence'} description="Writing example" /></ExpandAction>
                {showExample ? <div><PrintedNote>“{EXAMPLE}”</PrintedNote><Action type="button" onClick={() => updateText(EXAMPLE)}>Insert this example</Action></div> : null}
              </Surface>

            </aside>
          </div>

          <footer className={styles.footer}>
            <span className="visually-hidden" aria-live="polite">{resultsOpen ? hasSuggestions ? 'Possibilities loaded and updating.' : 'No specific Feeling or Need matches are available from this wording yet.' : canLoad ? 'Ready to explore feelings and needs.' : 'Enter an observation to explore feelings and needs.'}</span>
            {storageError || draftError ? <Notice tone="error">{storageError || draftError}</Notice> : null}
            {canLoad ? <Surface as="section" material="printedSection" className={styles.journalHandoff} aria-labelledby="journal-handoff-title">
              <div className={styles.handoffCopy}><SectionHeading as="h3" id="journal-handoff-title">Continue your reflection</SectionHeading><PrintedNote>Take this observation and its possibilities into the check-in, then review and save in Journal.</PrintedNote></div>
              <div className={styles.handoffActions}>
                <Action intent="primary" onClick={continueCheckIn}>{updatingCheckIn ? 'Use in this check-in' : 'Continue with check-in'}</Action>
                <Action type="button" material="text" onClick={convertToJournal}>Write directly in Journal</Action>
              </div>
            </Surface> : null}
          </footer>
        </Surface>
      </Surface>

      <Surface as="section" className={styles.overview} material="printedSection">
        <DisclosureRow variant="section" title={guide.overview.title} description="Research behind the writing approach" bodyClassName={styles.overviewBody}>
          {guide.overview.paragraphs.map((paragraph, index) => <PrintedNote size="body" key={index}>{paragraph}</PrintedNote>)}
        </DisclosureRow>
      </Surface>

      <Disclosure edge="block" id="observation-guide" className={styles.guide} open={guideOpen} onToggle={(event) => setGuideOpen(event.currentTarget.open)}>
        <DisclosureTrigger variant="row"><strong>Research behind observations</strong></DisclosureTrigger>
        {guideOpen ? <div className={styles.guideCard}>
          <header className={styles.guideIntro}>
            <SectionHeading>{guide.intro.title}</SectionHeading>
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
        title={slotDefinitions.find((slot) => slot.id === helpTopic)?.label ?? 'Observation help'}
        titleId="observation-help-title"
        onClose={() => setHelpTopic(null)}
        closeInitialFocus
        bodyClassName={styles.dialogBody}
      >
        <div>{helpTopic ? <ObservationHelpContent topic={helpTopic} /> : null}</div>
      </OverlayShell>
    </article>
  );
}
