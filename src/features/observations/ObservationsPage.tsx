import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';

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

export function GuideText({ text }: { text: string }) {
  return text.split(/(\[\d+(?:,\d+)*\])/g).map((part, index) => {
    const match = /^\[(\d+(?:,\d+)*)\]$/.exec(part);
    const numbers = match?.[1];
    if (!numbers) return part;
    return <span key={index} className={styles.guideCitations}>{numbers.split(',').map((number) => {
      const source = guide.sources[Number(number) - 1];
      if (!source) throw new Error(`Unknown Observation guide reference: ${number}`);
      return <a key={number} href={`#observation-guide-source-${source.id}`} aria-label={`Reference ${number}: ${source.authors}`}>[{number}]</a>;
    })}</span>;
  });
}

export function GuideContent({ blocks }: { blocks: GuideBlock[] }) {
  return blocks.map((block, blockIndex) => {
    if (block.type === 'paragraph') return <p key={blockIndex}><GuideText text={block.text} /></p>;
    return <div key={blockIndex} className={styles.guideExamples}>{block.items.map((item, itemIndex) => <article key={itemIndex}><p><strong>Starting wording:</strong> {item.evaluation}</p><p><strong>Added event detail:</strong> {item.observation}</p></article>)}</div>;
  });
}

export function ObservationHelpContent({ topic }: { topic: string }) {
  if (topic === 'slots') return <p>Quick Check shows which details the app noticed in your writing. “Found” means a pattern was detected, not that your account is correct or complete. You can keep your feelings and interpretations alongside the concrete details.</p>;
  if (topic === 'time') return <><p>Add a day, date, or general time so the moment is easier to place.</p><p><strong>For example:</strong> Yesterday at 3 p.m. · On Monday around noon.</p></>;
  if (topic === 'context') return <><p>Name the place or people if that helps someone picture the moment.</p><p><strong>For example:</strong> In the conference room with Alex · With my kids in the kitchen.</p></>;
  if (topic === 'sensory') return <><p>Describe a visible action or the words you heard. Your own feelings can stay in the text too.</p><p><strong>For example:</strong> They closed the laptop. · I heard “Please wrap this up.”</p></>;
  if (topic === 'measure') return <><p>A number, duration, or exact quote can make the moment easier to revisit. This detail is optional.</p><p><strong>For example:</strong> They called three times. · She said “I’ll handle it tomorrow.”</p></>;
  if (topic === 'matching') return <><p>This page searches a fixed local vocabulary built from the site's Feelings, Needs, Faux Feelings, and authored Observation relationships. Your text is not sent anywhere.</p><p>Words you name directly and specific event matches rank highest. Broader keyword relationships can also bring possible Needs into view, and the selected Needs are used to find Feeling words for the Met or Unmet view.</p><p>If the wording does not strongly match the index, the page still offers broader catalog starting points. These are words to consider, not conclusions about what you feel or need.</p></>;
  return <><p>An observation is a description of what happened: what someone could see, hear, quote, or count.</p><p>You can write in your own words. Quick Check only suggests details that may help another person picture the same moment. It does not decide whether your interpretation is true.</p></>;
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
          <h1>Observations</h1>
          <p>Write what happened in your own words. This page can point out concrete details and offer Feelings and Needs you may want to consider.</p>
        </div>
        <button type="button" className={styles.infoButton} onClick={() => setHelpTopic('basics')} aria-label="Observation basics">i</button>
      </header>

      <section className={styles.editor} data-material-role="sheet-body" aria-label="Observation editor">
        <div className={styles.editorCard} data-material-role="sheet-body">
          <div className={styles.editorGrid}>
            <div className={styles.field} data-testid="observation-workspace-main">
              <span id="observation-text-label" className={styles.editorLabel}>What did you notice?</span>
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
                    <button type="button" data-material-role="word" disabled={!canLoad} onClick={() => setShowSuggestions(true)} aria-label="Explore possible feelings and needs">Explore</button>
                    <button type="button" className={styles.clearUtility} data-material-role="word" onClick={clear} aria-label="Clear observation">Clear</button>
                  </div>
                ) : (
                  <>
                    {hasSuggestions ? (
                      <>
                        <header className={styles.resultsHeader}>
                          <div><h2 aria-label="Feelings and Needs to explore">Feelings &amp; Needs</h2><p>Possibilities to consider — you decide what fits.</p></div>
                          <div className={styles.resultActions}><button type="button" className={styles.reviseAction} data-material-role="word" onClick={reviseObservation} aria-label="Revise observation">Revise</button><button type="button" className={styles.clearText} data-material-role="word" onClick={clear} aria-label="Clear observation">Clear</button></div>
                        </header>

                        <div className={styles.resultPanels}>
                          <section className={styles.resultPanel} data-testid="observation-needs">
                            <h3>Needs that may be alive in you</h3>
                            {analysis.suggestions.needs.length ? <div className={styles.chips} data-material-controls="words">{analysis.suggestions.needs.map((need) => <Link key={need.slug} to={`/needs/${need.slug}`}>{need.title}</Link>)}</div> : <p>No specific Need suggestions from this wording yet.</p>}
                          </section>
                          <section className={styles.resultPanel} data-testid="observation-feelings">
                            <h3>Possible Feelings</h3>
                            {analysis.suggestions.feelings.length ? <div className={styles.chips} data-material-controls="words">{analysis.suggestions.feelings.map((feeling) => <Link key={feeling.slug} to={`/feelings/${feeling.slug}`}>{feeling.title}</Link>)}</div> : <p>No specific Feeling suggestions from this wording yet.</p>}
                            <div className={styles.modeControl}>
                              <p className={styles.modePrompt}>If these Needs are</p>
                              <div className={styles.modeToggle} data-material-controls="words" role="radiogroup" aria-label="Need status">
                                <button type="button" role="radio" aria-checked={feelingsMode === 'unmet'} onClick={() => setFeelingsMode('unmet')}>Unmet</button>
                                <button type="button" role="radio" aria-checked={feelingsMode === 'met'} onClick={() => setFeelingsMode('met')}>Met</button>
                              </div>
                              <p className={styles.modeHelp}>Changes Feeling possibilities only.</p>
                            </div>
                          </section>
                        </div>
                        <DisclosureRow title="Why these?" description="How these were chosen" bodyClassName={styles.basis}>
                            <div><p>{suggestionBasisSummary(analysis.suggestions)}</p><button type="button" className={`${styles.infoButton} ${styles.subtle}`} onClick={() => setHelpTopic('matching')} aria-label="How matching works">i</button></div>
                            {eventEvidence.slice(0, 2).map((entry) => <p key={entry.id}>{entry.explanation}</p>)}
                            {evidenceText.length ? <p>Text that contributed: {evidenceText.map((entry) => `“${entry}”`).join(', ')}.</p> : null}
                        </DisclosureRow>
                      </>
                    ) : (
                      <section className={styles.noResults} data-testid="observation-no-suggestions">
                        {hasConcreteObservation ? <><h2>No specific Feeling or Need matches yet</h2><p>Your observation already includes useful concrete details. I couldn't connect its wording with specific Feeling or Need possibilities yet.</p></> : <><h2>Not enough information yet</h2><p>I couldn't connect this wording with specific Feelings or Needs yet. Add a little more about what happened, who was involved, or what was said.</p></>}
                        <div className={styles.noResultActions}><button type="button" className={styles.reviseAction} data-material-role="word" onClick={reviseObservation}>Add more detail</button><button type="button" className={styles.clearText} data-material-role="word" onClick={clear} aria-label="Clear observation">Clear</button></div>
                      </section>
                    )}

                    <p className={styles.browse}><Link to="/feelings">Browse Feelings</Link><span aria-hidden="true">•</span><Link to="/needs">Browse Needs</Link></p>
                  </>
                )}
              </section>

              {detectedEntities.length ? (
                <DisclosureRow title="Recognized words" description={`${detectedEntities.length} ${detectedEntities.length === 1 ? 'word' : 'words'}`}>
                    <div className={styles.detectedLinks}>{detectedEntities.map((entity) => <Link key={`${entity.entityType}:${entity.slug}`} to={entityRoute(entity.entityType, entity.slug)}><span>{entity.text}</span><small>{entityTypeLabel(entity.entityType)} · {entity.title}</small></Link>)}</div>
                    {detectedEntities.some((entity) => entity.entityType === 'fauxFeeling') ? <p className={styles.termHelp}>A Faux Feeling may combine an emotion with an interpretation of what happened. The label does not mean the event was unreal.</p> : null}
                </DisclosureRow>
              ) : null}
            </div>

            <aside className={styles.supportRail} aria-label="Observation writing support">
              <section className={styles.quickCheck} data-material-role="printed-section">
                <div className={styles.slotHeader}>
                  <span>Quick Check</span>
                  <button type="button" className={`${styles.infoButton} ${styles.subtle}`} onClick={() => setHelpTopic('slots')} aria-label="How the observation checklist works">i</button>
                </div>
                <div className={styles.slots} role="list" aria-label="Observation slots">
                  {slotDefinitions.map((slot) => {
                    const satisfied = analysis.slots[slot.id].satisfied;
                    return (
                      <div key={slot.id} className={styles.slot} data-complete={satisfied} role="listitem">
                        <span aria-hidden="true" />
                        <span className={styles.slotLabel}>
                          <strong>{slot.label}</strong>
                          <button type="button" className={styles.slotInfo} onClick={() => setHelpTopic(slot.id)} aria-label={`About ${slot.label}`}>
                            <span aria-hidden="true">i</span>
                          </button>
                        </span>
                        <small>{satisfied ? 'Found' : slot.missing}</small>
                      </div>
                    );
                  })}
                </div>
              </section>

              <div className={styles.example}>
                <button type="button" onClick={() => setShowExample((current) => !current)} aria-expanded={showExample}><span><strong>{showExample ? 'Hide example sentence' : 'Show an example sentence'}</strong><small>Writing example</small></span><span aria-hidden="true">›</span></button>
                {showExample ? <div><p>“{EXAMPLE}”</p><button type="button" onClick={() => updateText(EXAMPLE)}>Insert this example</button></div> : null}
              </div>

            </aside>
          </div>

          <footer className={styles.footer}>
            <span className="visually-hidden" aria-live="polite">{resultsOpen ? hasSuggestions ? 'Possibilities loaded and updating.' : 'No specific Feeling or Need matches are available from this wording yet.' : canLoad ? 'Ready to explore feelings and needs.' : 'Enter an observation to explore feelings and needs.'}</span>
            {storageError || draftError ? <p role="alert" className={styles.handoffError}>{storageError || draftError}</p> : null}
            {canLoad ? <section className={styles.journalHandoff} aria-labelledby="journal-handoff-title">
              <span><strong id="journal-handoff-title">Continue your reflection</strong><span>Take this observation and its possibilities into the check-in, then review and save in Journal.</span></span>
              <div className={styles.handoffActions} data-material-controls="words">
                <button type="button" onClick={continueCheckIn}>{updatingCheckIn ? 'Use in this check-in' : 'Continue with check-in'}</button>
                <button type="button" className={styles.directWriting} onClick={convertToJournal}>Write directly in Journal</button>
              </div>
            </section> : null}
          </footer>
        </div>
      </section>

      <section className={styles.overview} data-material-role="printed-section">
        <DisclosureRow variant="section" title={guide.overview.title} description="Research behind the writing approach" bodyClassName={styles.overviewBody}>
          {guide.overview.paragraphs.map((paragraph, index) => <p key={index}>{paragraph}</p>)}
        </DisclosureRow>
      </section>

      <details id="observation-guide" className={styles.guide} open={guideOpen} onToggle={(event) => setGuideOpen(event.currentTarget.open)}>
        <summary><strong>Research behind observations</strong><span aria-hidden="true">›</span></summary>
        {guideOpen ? <div className={styles.guideCard} onClick={(event) => {
          const target = event.target as Element;
          const link = target.closest<HTMLAnchorElement>('a[href^="#observation-guide-source-"]');
          if (!link) return;
          const sourceId = link.getAttribute('href')?.slice(1);
          if (!sourceId) return;
          event.preventDefault();
          if (guideSection === 'references') {
            pendingSourceRef.current = null;
            window.requestAnimationFrame(() => focusGuideSource(sourceId));
          } else {
            pendingSourceRef.current = sourceId;
            setGuideSection('references');
          }
        }}>
          <header className={styles.guideIntro}>
            <h2>{guide.intro.title}</h2>
            {guide.intro.paragraphs.map((paragraph, index) => <p key={index}><GuideText text={paragraph} /></p>)}
          </header>
          <div className={styles.guideNavigation}>
            <label htmlFor="observation-research-topic">Research topic</label>
            <select id="observation-research-topic" data-material-role="field" className={styles.guideSelect} value={guideSection} onChange={(event) => setGuideSection(event.target.value)}>
              {guide.sections.map((section) => <option key={section.id} value={section.id}>{section.title}</option>)}
            </select>
            <nav className={styles.guideTabs} data-material-controls="words" aria-label="Research topics">
              {guide.sections.map((section) => (
                <button key={section.id} type="button" aria-pressed={guideSection === section.id} aria-controls="observation-guide-panel" onClick={() => setGuideSection(section.id)}>{section.title}</button>
              ))}
            </nav>
          </div>
          {activeGuideSection ? <section id="observation-guide-panel" className={styles.guidePanel} data-material-role="sheet-body" aria-label={activeGuideSection.title}>
            <div className={styles.guidePanelHeading}>
              <h3>{activeGuideSection.title}</h3>
            </div>
            <GuideContent blocks={activeGuideSection.content} />
            {activeGuideSection.id === 'references' ? <ol className={styles.guideSources}>
              {guide.sources.map((source, index) => <li key={source.id} id={`observation-guide-source-${source.id}`} tabIndex={-1}>
                <p>[{index + 1}] {source.citation}</p>
                <a href={source.url} target="_blank" rel="noopener noreferrer">{source.url}</a>
              </li>)}
            </ol> : null}
          </section> : null}
        </div> : null}
      </details>

      <OverlayShell open={Boolean(handoffConflict)} variant="dialog" title={handoffConflict === 'journal' ? 'Unfinished Journal entry' : 'Unfinished check-in'} onClose={() => setHandoffConflict(null)} closeInitialFocus>
        <div className={styles.handoffDialog}>
          {handoffConflict === 'journal' ? <>
            <p>Journal already has an unfinished entry. Your observation stays on this page while you save or clear that entry.</p>
            <button type="button" onClick={() => void navigate('/inventory/journal?compose=new')}>Open unfinished Journal</button>
          </> : handoffConflict ? <>
            <p>A previous check-in is saved{handoffConflict.checkIn.updatedAt ? ` from ${new Date(handoffConflict.checkIn.updatedAt).toLocaleString()}` : ''}. Continue it, or replace its unfinished work with a new check-in using this observation.</p>
            {handoffConflict.checkIn.observation ? <blockquote>{handoffConflict.checkIn.observation}</blockquote> : null}
            <button type="button" onClick={() => {
              const current = readAlexithymiaDraft();
              if (current) openCheckIn(current);
              else setHandoffConflict(null);
            }}>Continue saved check-in</button>
            <button type="button" onClick={() => transferToCheckIn(handoffConflict.checkIn, false)}>Replace with new check-in</button>
          </> : null}
          {storageError ? <p role="alert">{storageError}</p> : null}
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
