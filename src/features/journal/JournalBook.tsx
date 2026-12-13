import { SectionHeading, Action, ActionLink, CatalogMagnet, MagnetRow, Field, Surface, WritingField, SearchField, Readout, WordLabel, Notice, MetricReading, PageTurnSurface, FieldCaption, LineIcon, PrintedNote, PrintedRow, SelectionMark } from '../../ui';
import { orderedJournalPages } from './journalPageTurn';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { NeedCatalogPicker } from '../../components/forms/NeedCatalogPicker';
import { DisclosureRow } from '../../components/disclosure/DisclosureRow';
import { OverlayShell } from '../../components/overlays/OverlayShell';
import { IntensitySlider, formatIntensityRating } from '../../components/intensity/IntensitySlider';
import { feelings, needsBySlug } from '../../data/catalog';
import { clearJournalDraft, readJournalDraft, writeJournalDraft, type JournalComposerDraft } from '../../persistence/workflowDrafts';
import { createJournalRecord, hasGuidedSupportContent, journalDate, type JournalRecord } from './journalRepository';
import { ValenceArousalField } from './ValenceArousalField';
import styles from './JournalBook.module.css';

const catalog = [...feelings].sort((a, b) => a.title.localeCompare(b.title));
const blank = (): JournalComposerDraft => ({ notes: '', emotion: '', intensity: 5, feelings: [], selectedNeeds: [], tags: '', editingId: null });
export function formatJournalDate(value: string) { return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value)); }
export function localDateTime(value: string) {
  const date = new Date(value);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}
function initialNewDraft() {
  let draft = readJournalDraft() ?? blank();
  // The previous composer used the new-entry key for edits. Move that draft once.
  if (draft.editingId) {
    try { writeJournalDraft(draft, undefined, draft.editingId); clearJournalDraft(); } catch { /* Keep the original draft if storage is full. */ }
    draft = blank();
  }
  if (!draft.feelings?.length && draft.emotion) draft = { ...draft, feelings: draft.emotion.split(/[,|]/).filter(Boolean).map((feeling) => ({ feeling: feeling.trim(), intensity: draft.intensity || 5 })) };
  const observation = window.sessionStorage.getItem('allneeds.v2.journal.observationDraft')?.trim();
  if (observation) {
    const notes = draft.notes.includes(observation) ? draft.notes : [draft.notes, observation].filter(Boolean).join('\n\n');
    draft = { ...draft, notes };
    try { writeJournalDraft(draft); window.sessionStorage.removeItem('allneeds.v2.journal.observationDraft'); } catch { /* Keep the incoming observation available until saving works. */ }
  }
  return draft;
}

type Props = { entries: JournalRecord[]; initialEntryId: string | null; signedIn: boolean; onReturnHistory?: () => void; onSave: (entry: JournalRecord, editing: boolean) => boolean; onRemove: (entry: JournalRecord) => boolean };
export function JournalBook({ entries, initialEntryId, signedIn, onSave, onRemove, onReturnHistory }: Props) {
  const pages = useMemo(() => orderedJournalPages(entries), [entries]);
  const [pageId, setPageId] = useState<string | null>(initialEntryId);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(initialNewDraft);
  const [picker, setPicker] = useState(false);
  const [feelingSearch, setFeelingSearch] = useState('');
  const [error, setError] = useState('');
  const [draftStatus, setDraftStatus] = useState('');
  const paperRef = useRef<HTMLElement>(null);
  const activeRef = useRef({ draft, target: null as string | null, enabled: !initialEntryId });
  activeRef.current = { draft, target: editing ? pageId : null, enabled: !pageId || editing };
  const entry = pages.find((item) => item.id === pageId);
  const pageIndex = pages.findIndex((item) => item.id === pageId);

  const flush = () => {
    const active = activeRef.current;
    if (!active.enabled) return;
    try { writeJournalDraft(active.draft, undefined, active.target ?? undefined); setDraftStatus('Draft saved on this device'); }
    catch { setDraftStatus('Draft could not be saved. Keep this page open or save your entry.'); }
  };
  useEffect(() => {
    if (pageId && !editing) return;
    const timer = window.setTimeout(flush, 180);
    return () => window.clearTimeout(timer);
  }, [draft, editing, pageId]);
  useEffect(() => {
    const hide = () => { if (document.visibilityState === 'hidden') flush(); };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', hide);
    return () => { flush(); window.removeEventListener('pagehide', flush); document.removeEventListener('visibilitychange', hide); };
  }, []);
  useEffect(() => { paperRef.current?.scrollTo({ top: 0 }); }, [pageId, editing]);

  const patch = (change: Partial<JournalComposerDraft>) => { setDraft((current) => ({ ...current, ...change })); setError(''); setDraftStatus('Saving draft…'); };
  const turn = (id: string | null) => {
    flush(); setPageId(id); setEditing(false); setPicker(false); setError('');
    if (!id) setDraft(readJournalDraft() ?? blank());
  };
  const older = () => { if (pages[pageId ? pageIndex + 1 : 0]) turn(pages[pageId ? pageIndex + 1 : 0]!.id); };
  const newer = () => { if (!pageId) return; if (pageIndex === 0 && onReturnHistory) { flush(); onReturnHistory(); return; } turn(pageIndex > 0 ? pages[pageIndex - 1]!.id : null); };
  const startEdit = () => {
    if (!entry) return;
    setDraft(readJournalDraft(undefined, entry.id) ?? {
      notes: entry.notes, emotion: entry.emotion, intensity: entry.intensity ?? 5, feelings: entry.feelings,
      selectedNeeds: entry.needs, tags: entry.tags.join(', '), editingId: entry.id, mood: entry.mood,
      experiencedAt: entry.experiencedAtISO ? localDateTime(entry.experiencedAtISO) : '', guidedSupport: entry.guidedSupport,
    });
    setEditing(true); setError('');
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.notes.trim() && !draft.feelings?.length && !draft.selectedNeeds.length && !draft.mood && !hasGuidedSupportContent(draft.guidedSupport)) { setError('Add a reflection, feeling, related need, or mood before saving.'); return; }
    if (draft.experiencedAt && !Number.isFinite(Date.parse(draft.experiencedAt))) { setError('Choose a valid date and time for this moment.'); return; }
    const experiencedAtISO = draft.experiencedAt ? new Date(draft.experiencedAt).toISOString() : undefined;
    if (experiencedAtISO && localDateTime(experiencedAtISO) !== draft.experiencedAt?.slice(0, 16)) { setError('That local time is unavailable because the clocks changed. Choose another time.'); return; }
    const data = {
      notes: draft.notes, feelings: draft.feelings ?? [], needs: draft.selectedNeeds,
      tags: [...new Set(draft.tags.split(',').map((tag) => tag.replace(/^#/, '').trim()).filter(Boolean))],
      guidedSupport: draft.guidedSupport, mood: draft.mood, experiencedAtISO,
    };
    if (editing && !entry) { setError('This entry is no longer here. Your edit draft is still saved on this device.'); return; }
    const record = editing && entry ? {
      ...entry, ...data, notes: data.notes.trim(), emotion: data.feelings.map((item) => item.feeling).join(', '),
      intensity: data.feelings.some((item) => item.ratingSource !== 'unknown')
        ? Math.max(...data.feelings.filter((item) => item.ratingSource !== 'unknown').map((item) => item.intensity))
        : undefined,
    } : createJournalRecord({ ...data, source: draft.guidedSupport ? 'lane' : 'journal' });
    if (!onSave(record, editing)) return;
    activeRef.current.enabled = false;
    try { clearJournalDraft(undefined, editing ? pageId ?? undefined : undefined); } catch { /* The saved record is durable; retain the draft if its cleanup is blocked. */ }
    setDraft(blank()); setEditing(false);
    // Saving a new page returns to History; saving an edit stays on the saved page.
  };
  const clear = () => { const next = blank(); next.editingId = editing ? pageId : null; setDraft(next); setError(''); setDraftStatus('Saving draft…'); };
  const tags = [...new Set(entries.flatMap((item) => item.tags))].sort();
  const isForm = !pageId || editing;
  const canTurnOlder = Boolean(pages[pageId ? pageIndex + 1 : 0]);
  const canTurnNewer = Boolean(pageId);

  return <PageTurnSurface className={styles.book} older={older} newer={newer} enabled={Boolean(pageId) && !editing && !picker} keyboard>
    <Surface as="section" ref={paperRef} className={styles.paper} material="journalPaper" aria-label={isForm ? 'Journal writing page' : 'Saved journal page'}>
      <div className={styles.paperContent} key={`${pageId ?? 'new'}-${editing}`}>
        <header className={styles.paperHeader}><SectionHeading as="h3">{isForm ? editing ? 'Edit entry' : 'New entry' : entry ? formatJournalDate(journalDate(entry)) : 'Page unavailable'}</SectionHeading></header>
        {isForm ? <form onSubmit={save} className={styles.form}>
          <div className={styles.formPages}>
            <section className={styles.reflectionSheet}>
              <label><FieldCaption variant="section">Reflection</FieldCaption><WritingField aria-label="Reflection" data-dialog-initial-focus value={draft.notes} onChange={(event) => patch({ notes: event.target.value })} /></label>
            </section>
            <Surface as="aside" material="sheetBody" className={styles.sidebar}>
              {error ? <Notice tone="error">{error}</Notice> : null}
              <DisclosureRow title="Emotional coordinates" description="Optional · valence and arousal">
                <fieldset className={styles.mood}><legend className="visually-hidden">Emotional coordinates</legend><ValenceArousalField mood={draft.mood} onChange={(mood) => patch({ mood })} /></fieldset>
              </DisclosureRow>
              <Surface material="printedSection" className={styles.metadata}>
                <PrintedRow className={styles.metaRow}><FieldCaption>Feeling</FieldCaption><div className={styles.catalogControl}>
                  <Action material="command" aria-label="Feeling" aria-expanded={picker} onClick={() => setPicker(!picker)}><span>{draft.feelings?.length ? draft.feelings.map((item) => item.feeling).join(', ') : 'Choose feelings'}</span><LineIcon name={picker?'up':'down'} /></Action>
                  <OverlayShell open={picker} variant="sheet" title="Feelings" onClose={() => setPicker(false)} bodyClassName={styles.pickerSheetBody}>
                    <div className={styles.pickerSheet}>
                    <PrintedNote size="caption">Move a slider above zero to include a feeling and record its intensity.</PrintedNote>
                    <SearchField label="Search feelings" placeholder="Search feelings" value={feelingSearch} onChange={(event) => setFeelingSearch(event.target.value)} autoComplete="off" />
                    <div className={styles.feelingOptions}>
                      {catalog.filter((item) => item.title.toLowerCase().includes(feelingSearch.toLowerCase().trim())).map((item) => {
                        const rating = draft.feelings?.find((selected) => selected.feeling.toLowerCase() === item.title.toLowerCase());
                        return <Surface material="printedSection" key={item.slug} className={styles.feelingRating} data-selected={Boolean(rating)}>
                          <div className={styles.feelingRatingHeader}>
                            <FieldCaption>{item.title}</FieldCaption><SelectionMark selected={Boolean(rating)} compact />
                            <Readout active={Boolean(rating)}>{rating?.ratingSource === 'unknown' ? 'Not rated' : formatIntensityRating(rating?.intensity ?? 0)}</Readout>
                          </div>
                          <IntensitySlider
                            label={`${item.title} intensity; zero means not selected`}
                            value={rating?.ratingSource === 'unknown' ? 0 : (rating?.intensity ?? 0)}
                            min={0} max={10} step={1}
                            lowLabel="0 · None" middleLabel="5 · Moderate" highLabel="10 · Strong"
                            onChange={(value) => {
                              patch({ feelings: [
                                ...(draft.feelings ?? []).filter((selected) => selected.feeling.toLowerCase() !== item.title.toLowerCase()),
                                ...(value ? [{ feeling: item.title, intensity: value }] : []),
                              ].sort((a, b) => a.feeling.localeCompare(b.feeling)) });
                            }}
                          />
                          {rating?.ratingSource === 'unknown' ? <PrintedNote size="caption" className={styles.unknownRating}>This intensity was not recorded. Move the slider to rate it.</PrintedNote> : null}
                        </Surface>;
                      })}
                    </div><div className={styles.pickerActions}><Action type="button" onClick={() => patch({ feelings: [] })}>Clear</Action><Action type="button" intent="primary" onClick={() => setPicker(false)}>Done</Action></div>
                    </div>
                  </OverlayShell>
                </div></PrintedRow>
                <PrintedRow className={styles.metaRow}><FieldCaption id="journal-needs">Needs</FieldCaption><div><NeedCatalogPicker onOpen={()=>setPicker(false)} labelId="journal-needs" selectedNeeds={draft.selectedNeeds} onChange={(selectedNeeds) => patch({ selectedNeeds })} presentation="sheet" /></div></PrintedRow>
                <PrintedRow className={styles.metaRow}><FieldCaption as="label" htmlFor="journal-tags">Tags</FieldCaption><div><Field id="journal-tags" list="journal-tag-suggestions" value={draft.tags} onChange={(event) => patch({ tags: event.target.value })} placeholder="Add tags" aria-description="Separate tags with commas" /></div><datalist id="journal-tag-suggestions">{tags.map((tag) => <option key={tag} value={tag} />)}</datalist></PrintedRow>
              </Surface>
              <DisclosureRow title="Date & reflection prompts">
                <label className={styles.dateField}><FieldCaption>When was this moment?</FieldCaption><Field type="datetime-local" value={draft.experiencedAt ?? ''} onChange={(event) => patch({ experiencedAt: event.target.value })} /></label>
                <PrintedNote as="small" size="caption">Leave blank to use {editing && entry ? 'the original entry date' : 'the time you save'}. The original save time is kept separately.</PrintedNote>
                <ul className={styles.prompts}><li><PrintedNote size="caption">What did you notice in your body, thoughts, or emotions?</PrintedNote></li><li><PrintedNote size="caption">What was happening when you noticed it?</PrintedNote></li><li><PrintedNote size="caption">What would be useful to understand, request, or do next?</PrintedNote></li></ul>
              </DisclosureRow>
              {editing ? <Action type="button" onClick={() => turn(pageId)}>Back to saved page</Action> : null}
              <div className={styles.actions}><Action type="button" onClick={clear}>Clear</Action><Action type="submit" intent="primary">Save</Action></div>
              <PrintedNote as="small" size="caption">Save keeps this entry on this device. {signedIn ? 'When online, saved entries are also backed up to your profile automatically. Check Account & data for the confirmed time.' : 'Signed out; export a backup or sign in to back up to your profile.'}</PrintedNote>
              <p className="visually-hidden" role="status">{draftStatus}</p>
            </Surface>
          </div>
        </form> : entry ? <div className={styles.readerPages}>
          <section className={`${styles.reflectionSheet} ${styles.savedSheet}`}><FieldCaption variant="section">Reflection</FieldCaption><Surface material="writingSurface" className={styles.savedReflection}><PrintedNote size="body">{entry.notes || 'No written reflection on this page.'}</PrintedNote>
            {entry.guidedSupport ? <DisclosureRow title="Check-in context">
              {entry.guidedSupport.observation && !entry.notes.includes(entry.guidedSupport.observation) ? <PrintedNote>Situation: {entry.guidedSupport.observation}</PrintedNote> : null}
              {entry.guidedSupport.terms.length ? <PrintedNote>Chosen words: {entry.guidedSupport.terms.map((term) => `${term.label} (${term.decision === 'maybe' ? 'Maybe · ' : term.decision === 'fits' ? 'Fits · ' : ''}${term.role})`).join(' · ')}</PrintedNote> : null}
              {entry.guidedSupport.noWordYet ? <PrintedNote>No emotion word felt clear yet.</PrintedNote> : null}
              {entry.guidedSupport.bodyClues?.length ? <PrintedNote>Body clues: {entry.guidedSupport.bodyClues.map((clue) => `${clue.label} (${Number((clue.intensity / 10).toFixed(1))}/10)`).join(' · ')}</PrintedNote> : entry.guidedSupport.bodyClear ? <PrintedNote>No clear body clues were reported.</PrintedNote> : null}
              {entry.guidedSupport.overallRatings && Object.keys(entry.guidedSupport.overallRatings).length ? <PrintedNote>Overall-feeling clues: {Object.entries(entry.guidedSupport.overallRatings).map(([dimension, value]) => `${dimension === 'power' ? 'Ability to influence' : dimension === 'expectedness' ? 'Familiar or surprising' : dimension === 'pleasantness' ? 'Pleasantness' : 'Energy'} ${Math.round(value * 4) + 1}/5`).join(' · ')}</PrintedNote> : null}
              {entry.guidedSupport.statement && entry.guidedSupport.statement !== entry.notes ? <PrintedNote>Original check-in statement: {entry.guidedSupport.statement}</PrintedNote> : null}
            </DisclosureRow> : null}
          </Surface></section>
          <Surface as="aside" material="sheetBody" className={styles.sidebar}>
            {entry.mood ? <MetricReading label="Emotional coordinates" value={entry.mood.kind === 'rated' ? `Valence ${entry.mood.value > 0 ? '+' : ''}${entry.mood.value}${entry.mood.arousal === undefined ? ' · Arousal not recorded' : ` · Arousal ${entry.mood.arousal > 0 ? '+' : ''}${entry.mood.arousal}`}` : entry.mood.kind === 'mixed' ? 'Mixed feelings' : 'Not sure'} /> : <PrintedNote as="small" size="caption">Emotional coordinates were not recorded.</PrintedNote>}
            <div className={styles.chips}>{entry.feelings.map((item) => <WordLabel key={item.feeling}>{item.feeling} · {item.ratingSource === 'unknown' ? 'intensity not recorded' : `${item.intensity}/10`}</WordLabel>)}</div>
            {entry.needs.length > 0 && <MagnetRow>{entry.needs.map(slug => {
              const need = needsBySlug.get(slug);
              return need ? <CatalogMagnet key={slug} kind="need" word={need} />
                : <ActionLink key={slug} material="text" to={`/needs/${slug}`}>{slug}</ActionLink>;
            })}</MagnetRow>}
            {entry.tags.length > 0 && <div className={styles.chips}>{entry.tags.map(tag => <WordLabel key={tag}>#{tag}</WordLabel>)}</div>}
            {entry.sensations.length ? <PrintedNote>Body sensations: {entry.sensations.join(', ')}</PrintedNote> : null}
            {entry.strategies.length ? <PrintedNote>Strategies: {entry.strategies.join(', ')}</PrintedNote> : null}
            <PrintedNote as="small" size="caption">Originally saved {formatJournalDate(entry.createdAtISO ?? entry.dateISO)}</PrintedNote>
            <div className={styles.actions}><Action type="button" onClick={startEdit}>Edit entry</Action><Action type="button" onClick={() => { if (onRemove(entry)) turn(null); }}>Delete entry</Action></div>
          </Surface>
        </div> : <PrintedNote>This entry is no longer on this device. Your draft remains on the blank newest page.</PrintedNote>}
      </div>
    </Surface>
    {canTurnOlder || canTurnNewer ? <Surface as="footer" material="printedSection" className={styles.pageFooter}><nav className={styles.pageNav} aria-label="Journal pages">
      {canTurnOlder ? <Action type="button" material="quiet" size="icon" className={styles.olderTurn} onClick={older} aria-label="Turn to older journal page"><LineIcon name="back" /></Action> : <span />}
      {canTurnNewer ? <Action type="button" material="quiet" size="icon" className={styles.newerTurn} onClick={newer} aria-label={pageIndex > 0 ? 'Turn to newer journal page' : onReturnHistory ? 'Return to History' : 'Turn to blank new journal page'}><LineIcon name="forward" /></Action> : null}
    </nav></Surface> : null}
  </PageTurnSurface>;
}
