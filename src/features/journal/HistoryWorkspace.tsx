import { CommandCopy, PrintedNote, PlotReading, PrintedRow, LineIcon, PageHeading, Action, Field, SelectField, CheckField, Notice, Surface, WordLabel, MetricReading, SearchField, PageTurnSurface, FieldCaption, SectionHeading } from '../../ui';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { DisclosureRow } from '../../components/disclosure/DisclosureRow';
import { EInkDisplay } from '../../components/materials/EInkDisplay';
import { orderedJournalPages } from './journalPageTurn';
import { needsBySlug } from '../../data/catalog';
import { formatJournalDate } from './JournalBook';
import { HistoryChart } from './HistoryChart';
import { HistoryOverview } from './HistoryOverview';
import { addDays, buildHistorySeries, dateKey, defaultHistorySettings, filterHistory, historyCsv, historyGrouping, historySummary, historyWindow, previousWindow, reportedValue, shiftWindow, type DateWindow, type HistorySettings } from './historyModel';
import { readHistoryAnnotations, readHistorySettings, writeHistoryAnnotations, writeHistorySettings } from './historyRepository';
import { journalDate, type JournalRecord } from './journalRepository';
import { MAX_VISIBLE_MS, MIN_VISIBLE_MS, panHistory, visibleWindow, zoomHistory } from './historyViewport';
import styles from './HistoryWorkspace.module.css';

type Props = { entries: JournalRecord[]; onOpenEntry: (id: string) => void; journalSettings?: React.ReactNode; entryActions?: React.ReactNode };
const number = (value: number | null) => value === null ? '—' : String(Math.round(value * 10) / 10);
export function HistoryWorkspace({ entries, onOpenEntry, journalSettings, entryActions }: Props) {
  const [settings, setSettings] = useState(() => readHistorySettings(defaultHistorySettings(entries)));
  const [annotations, setAnnotations] = useState(readHistoryAnnotations);
  const [annotationDate, setAnnotationDate] = useState(() => dateKey(new Date()));
  const [annotationLabel, setAnnotationLabel] = useState('');
  const [annotationError, setAnnotationError] = useState('');
  const [selection, setSelection] = useState<{ ids: string[]; label: string } | null>(null);
  const [returnView, setReturnView] = useState<(Pick<HistorySettings, 'period' | 'from' | 'to'> & { viewport: DateWindow | null }) | null>(null);
  const [viewport, setViewport] = useState<DateWindow | null>(null);
  const changeViewport = useCallback((next: DateWindow) => setViewport(next), []);
  const [exportOpen, setExportOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [hiddenSeries, setHiddenSeries] = useState<string[]>([]);
  const latestEntry = useMemo(() => orderedJournalPages(entries)[0], [entries]);
  const toggleSeries = (name: string) => setHiddenSeries(current => current.includes(name) ? current.filter(item => item !== name) : [...current, name]);
  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [includeText, setIncludeText] = useState(false);
  const [feedback, setFeedback] = useState('');
  useEffect(() => { writeHistorySettings(settings); setSelection(null); }, [settings]);
  const patch = (value: Partial<HistorySettings>) => setSettings((current) => ({ ...current, ...value }));
  const changePeriod = (value: Partial<HistorySettings>) => { setSelectedDay(null); setReturnView(null); setViewport(null); patch(value); };
  const savedRange = useMemo(() => historyWindow(settings, entries), [entries, settings]);
  const range = viewport ?? savedRange;
  const fullRange = useMemo(() => historyWindow({...settings, period:'all'}, entries), [entries, settings]);
  const overviewChange = (next: DateWindow) => {
    if (returnView) patch({period:returnView.period,from:returnView.from,to:returnView.to});
    setReturnView(null); setSelection(null); setSelectedDay(null); setViewport(next);
  };
  const isSingleDay = historyGrouping(settings, range) === 'entry' || range.days === 1 || range.end - range.start <= 86400000;
  const gestureZoom = (factor: number) => setViewport(zoomHistory(range, factor, .75));
  const drillIntoPeriod = (start: number, end: number) => {
    setReturnView(current => current ?? { period: settings.period, from: settings.from, to: settings.to, viewport });
    setViewport(null);
    patch({ period: 'custom', from: dateKey(start), to: dateKey(end - 1) });
  };
  const drillIntoDay = (day: string) => {
    if (isSingleDay) return;
    setSelectedDay(day);
    setReturnView(current => current ?? { period: settings.period, from: settings.from, to: settings.to, viewport });
    setViewport(null);
    patch({ period: 'custom', from: day, to: day });
  };
  const backToPeriod = () => {
    if (!returnView) return;
    patch({ period: returnView.period, from: returnView.from, to: returnView.to });
    setViewport(returnView.viewport);
    setReturnView(null);
  };
  const previousRange = useMemo(() => viewport ? visibleWindow(range.start - (range.end - range.start), range.start) : previousWindow(range), [range, viewport]);
  const matching = useMemo(() => filterHistory(entries, settings, range), [entries, range, settings]);
  const previous = useMemo(() => filterHistory(entries, settings, previousRange), [entries, previousRange, settings]);
  const series = useMemo(() => buildHistorySeries(matching, settings, range), [matching, range, settings]);
  const previousSeries = useMemo(() => settings.comparison ? buildHistorySeries(previous, settings, previousRange).map((item) => ({ ...item, previous: true,
    points: item.points.map((point) => ({ ...point, time: viewport ? point.time + range.end - range.start : addDays(point.time, range.days), day: point.day + range.days })),
    segments: item.segments.map((segment) => segment.map((point) => ({ ...point, time: viewport ? point.time + range.end - range.start : addDays(point.time, range.days), day: point.day + range.days }))),
  })) : [], [previous, previousRange, range.days, range.end, range.start, settings, viewport]);
  const summary = historySummary(matching, settings, range), priorSummary = historySummary(previous, settings, previousRange);
  const options = useMemo(() => ({
    feelings: [...new Map(entries.flatMap((entry) => entry.feelings.map((item) => [item.feeling.toLocaleLowerCase(), item.feeling] as const))).values()].sort((a, b) => a.localeCompare(b)),
    needs: [...new Set(entries.flatMap((entry) => entry.needs))].sort(), tags: [...new Set(entries.flatMap((entry) => entry.tags))].sort(),
  }), [entries]);
  const latestDay = matching.reduce<string | null>((latest, entry) => {
    const day = dateKey(journalDate(entry));
    return latest === null || day > latest ? day : latest;
  }, null);
  const activeDay = selectedDay && matching.some(entry => dateKey(journalDate(entry)) === selectedDay) ? selectedDay : latestDay;
  const selectedRecords = activeDay ? matching.filter(entry => dateKey(journalDate(entry)) === activeDay) : [];
  const selectedScores = (settings.metric === 'mood' ? ['Pleasantness', 'Arousal'] : settings.feelings.slice(0, 3)).map(name => {
    const values = selectedRecords.map(entry => reportedValue(entry, settings.metric, name)).filter((value): value is number => value !== undefined);
    return { name, value: settings.metric === 'frequency' ? selectedRecords.length ? selectedRecords.filter(entry => entry.feelings.some(item => item.feeling.toLowerCase() === name.toLowerCase())).length / selectedRecords.length * 100 : null
      : values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null };
  });
  const selectedFeelings = [...new Set(selectedRecords.flatMap(entry => entry.feelings.map(item => item.feeling)))];
  const selectedNeeds = [...new Set(selectedRecords.flatMap(entry => entry.needs))];
  const recentWords = (words: string[][]) => {
    const counts = new Map<string, number>();
    words.forEach(items => new Set(items).forEach(word => counts.set(word, (counts.get(word) ?? 0) + 1)));
    return [...counts].sort((a,b) => b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,3).map(([word])=>word);
  };
  const periodFeelings = recentWords(matching.map(entry => entry.feelings.map(item=>item.feeling)));
  const periodNeeds = recentWords(matching.map(entry => entry.needs));
  const visibleEntries = [...matching].sort((a, b) => {
    if (settings.sort === 'highest' || settings.sort === 'lowest') {
      const av = reportedValue(a, settings.metric, settings.feelings[0] ?? ''), bv = reportedValue(b, settings.metric, settings.feelings[0] ?? '');
      if (av === undefined) return bv === undefined ? 0 : 1; if (bv === undefined) return -1;
      return settings.sort === 'highest' ? bv - av : av - bv;
    }
    return (settings.sort === 'oldest' ? 1 : -1) * journalDate(a).localeCompare(journalDate(b));
  });
  // Keep the overview legible: report real within-day variation as words when
  // someone opens the day, rather than overlaying unexplained whiskers on the chart.
  const dayRanges = useMemo(() => {
    if (!isSingleDay || settings.metric === 'frequency') return [];
    const names = settings.metric === 'mood' ? ['Pleasantness', 'Arousal'] : settings.feelings.slice(0, 3);
    return names.flatMap((name) => {
      const values = matching.map((entry) => reportedValue(entry, settings.metric, name)).filter((value): value is number => value !== undefined);
      if (values.length < 2) return [];
      const low = Math.min(...values), high = Math.max(...values);
      return low === high ? [] : [{ name, low, high, rated: values.length }];
    });
  }, [isSingleDay, matching, settings.metric, settings.feelings]);
  const formatScore = (value: number) => `${settings.metric === 'mood' && value > 0 ? '+' : ''}${number(value)}`;
  const focusCount = [settings.query, settings.feelingFilter, settings.need, settings.tag, settings.minIntensity !== 1 || settings.maxIntensity !== 10].filter(Boolean).length;
  const currentDates = viewport && range.end - range.start < 36 * 3600000
    ? `${new Date(range.start).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} – ${new Date(range.end).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}`
    : isSingleDay ? new Date(range.start).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })
    : `${new Date(range.start).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} – ${new Date(range.end - 1).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;
  const priorDates = `${dateKey(previousRange.start)} – ${dateKey(addDays(previousRange.end, -1))}`;
  const selectPoints = (ids: string[], label: string, aggregate: boolean) => {
    if (!aggregate && ids.length === 1) onOpenEntry(ids[0]!); else setSelection({ ids, label });
  };
  const addAnnotation = () => {
    if (!annotationDate || !annotationLabel.trim()) return;
    try {
      setAnnotations(writeHistoryAnnotations([...annotations, { id: crypto.randomUUID(), date: annotationDate, label: annotationLabel.trim().slice(0, 160) }]));
      setAnnotationLabel(''); setAnnotationError('');
    } catch { setAnnotationError('The note could not be saved. Check device storage and try again.'); }
  };
  const exportCsv = () => {
    const content = historyCsv(matching, settings, range, includeText);
    const url = URL.createObjectURL(new Blob(['\uFEFF', content], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a'); link.href = url; link.download = `allneeds-history-${dateKey(range.start)}-${dateKey(addDays(range.end, -1))}.csv`; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000); setFeedback(`Exported ${matching.length} matching entries${includeText ? ' with reflections' : ' without reflections'}.`);
  };
  const entryButton = (entry: JournalRecord, showNote = false) => <Action type="button" className={styles.entryButton} material="command" key={entry.id} onClick={() => { setToolsOpen(false); setExportOpen(false); onOpenEntry(entry.id); }}>
    <PrintedNote as="time" size="caption" dateTime={journalDate(entry)}>{formatJournalDate(journalDate(entry))}</PrintedNote>
    {entry.experiencedAtISO && dateKey(entry.experiencedAtISO) !== dateKey(entry.createdAtISO ?? entry.dateISO) ? <PrintedNote as="small" size="caption">Plotted by experienced date · originally saved {formatJournalDate(entry.createdAtISO ?? entry.dateISO)}</PrintedNote> : null}
    <CommandCopy title={entry.feelings.map((item) => `${item.feeling}${item.ratingSource === 'unknown' ? ' · not rated' : ` ${item.intensity}/10`}`).join(' · ') || 'Reflection'} />
    <PrintedNote as="small" size="caption">{entry.mood?.kind === 'rated' ? `Valence ${entry.mood.value > 0 ? '+' : ''}${entry.mood.value}${entry.mood.arousal === undefined ? ' · arousal not recorded' : ` · Arousal ${entry.mood.arousal > 0 ? '+' : ''}${entry.mood.arousal}`}` : entry.mood?.kind === 'mixed' ? 'Mixed feelings' : entry.mood?.kind === 'unsure' ? 'Emotional coordinates: not sure' : 'Emotional coordinates not recorded'}{entry.tags.length ? ` · ${entry.tags.map((tag) => `#${tag}`).join(' ')}` : ''}</PrintedNote>
    {showNote && entry.notes ? <PrintedNote as="span" className={styles.notePreview}>{entry.notes}</PrintedNote> : null}
    <PrintedNote as="span" size="caption">Open journal page</PrintedNote>
  </Action>;

  return <PageTurnSurface as="section" older={()=>{if(latestEntry)onOpenEntry(latestEntry.id);}} className={`${styles.workspace}`} aria-label="Emotional history" data-history-period={viewport ? 'exploring' : settings.period} data-history-measure={settings.metric}>
    <header className={styles.historyHeader}><PageHeading className={styles.historyTitle}>History</PageHeading><div className={styles.headerActions}>{entryActions}</div></header>
    <EInkDisplay className={styles.graphCard}>
      <div className={styles.displayHeader}><label className={styles.displayPeriod}><span className="visually-hidden">Period</span><SelectField aria-label="Period" value={viewport ? 'exploring' : settings.period} onChange={(event) => { const period = event.target.value as HistorySettings['period']; changePeriod({ period }); if (period === 'custom') setToolsOpen(true); }}>{viewport ? <option value="exploring">Exploring</option> : null}<option value="recent">Recent</option><option value="7">7 days</option><option value="30">30 days</option><option value="90">90 days</option><option value="all">All history</option><option value="custom">Custom</option></SelectField></label><Action type="button" className={styles.toolsButton} material="quiet" size="icon" aria-label={toolsOpen ? 'Close History settings' : 'History settings'} aria-expanded={toolsOpen} aria-controls="history-display-settings" onClick={() => { setToolsOpen(value => !value); setExportOpen(false); }}>
          <LineIcon name="settings" />
          {focusCount ? <PrintedNote as="span" size="caption">{focusCount}</PrintedNote> : null}
        </Action></div>
    {toolsOpen && <section id="history-display-settings" className={`${styles.workspace}`} aria-label="History settings" data-page-gesture-exclude>
      <Surface material="printedSection" className={styles.graphControls} aria-label="Graph controls">


        <form className={styles.controls} onSubmit={(event) => event.preventDefault()}>
          
          <label><FieldCaption>Show</FieldCaption><SelectField aria-label="History measure" value={settings.metric} onChange={(event) => {
            const metric = event.target.value as HistorySettings['metric'];
            setHiddenSeries([]);
            patch({ metric, feelings: settings.feelings.length ? settings.feelings : options.feelings.slice(0, 1) });
             
          }}><option value="mood">Pleasantness &amp; arousal</option><option value="intensity">Feeling intensity</option><option value="frequency">Feeling frequency</option></SelectField></label>
          
        </form>
              <div className={styles.quickTimeline}>
        <Action material="key" size="icon" aria-label="Previous period" onClick={() => viewport ? setViewport(panHistory(range, -1)) : patch(shiftWindow(range, -1))}><LineIcon name="back" /></Action>
        <Action material="key" size="icon" aria-label="Zoom out" onClick={() => gestureZoom(2)} disabled={range.end - range.start >= MAX_VISIBLE_MS}><LineIcon name="minus" /></Action>
        <Action material="key" size="icon" aria-label="Zoom in" onClick={() => gestureZoom(.5)} disabled={range.end - range.start <= MIN_VISIBLE_MS}><LineIcon name="add" /></Action>
        <Action material="key" size="icon" aria-label="Next period" onClick={() => viewport ? setViewport(panHistory(range, 1)) : patch(shiftWindow(range, 1))}><LineIcon name="forward" /></Action>
        {viewport && <Action type="button" onClick={() => { setViewport(null); setReturnView(null); }}>Reset zoom</Action>}
      </div>
        <p className="visually-hidden">{isSingleDay ? settings.metric === 'frequency' ? 'Frequency among recorded entries · zoom or drag to explore time' : 'Individual recorded moments · zoom or drag to explore time' : settings.metric === 'frequency' ? 'Daily share · pinch or drag the graph to explore time' : `${historyGrouping(settings, range) === 'month' ? 'Monthly' : historyGrouping(settings, range) === 'week' ? 'Weekly' : 'Daily'} averages · pinch or drag the graph to explore time`}</p>
        {!viewport && settings.period === 'custom' ? <div className={styles.dateRange}><label><FieldCaption>From</FieldCaption><Field aria-label="Start date" type="date" value={settings.from} max={settings.to || undefined} onChange={(event) => changePeriod({ from: event.target.value })} /></label><label><FieldCaption>Through</FieldCaption><Field aria-label="End date" type="date" min={settings.from || undefined} value={settings.to} onChange={(event) => changePeriod({ to: event.target.value })} /></label></div> : null}
        {settings.metric !== 'mood' ? <div className={styles.seriesControls} aria-label="Feelings on the graph">
          {[0, 1, 2].map((index) => <label key={index}><FieldCaption>{index === 0 ? 'Feeling' : `Compare ${index}`}</FieldCaption><SelectField aria-label={index === 0 ? 'Graph feeling' : `Compare feeling ${index}`} value={settings.feelings[index] ?? ''} onChange={(event) => {
            const next = [...settings.feelings]; next[index] = event.target.value;
            patch({ feelings: [...new Set(next.filter(Boolean))] });
          }}><option value="">{index === 0 ? 'Choose a feeling' : 'None'}</option>{options.feelings.filter((feeling) => feeling === settings.feelings[index] || !settings.feelings.includes(feeling)).map((feeling) => <option key={feeling}>{feeling}</option>)}</SelectField></label>)}
        </div> : null}

        {settings.metric === 'mood' && !entries.some((entry) => entry.mood?.kind === 'rated') ? <PrintedNote size="caption" className={styles.subtle}>Place a point in the Journal to begin the pleasantness and arousal lines.</PrintedNote> : null}
      </Surface>
      <DisclosureRow title="Period summary"><div className={styles.reviewSummary} aria-label="Period summary">
        <MetricReading value={<>{summary.entries}</>} label={<>matching entries</>} /><MetricReading value={<>{summary.loggedDays} / {summary.days}</>} label={<>days with entries</>} />
        {settings.metric === 'frequency' ? <><MetricReading value={<>{summary.mentioned} / {summary.entries}</>} label={<>entries mention {settings.feelings[0] ?? 'a selected feeling'}</>} /><MetricReading value={<>{summary.entries ? `${Math.round(summary.mentioned / summary.entries * 100)}%` : '—'}</>} label={<>share of logged entries</>} /></> : settings.metric === 'mood' ? <><MetricReading value={<>{number(summary.median)}</>} label={<>median pleasantness · {summary.rated} ratings{summary.low === null ? '' : ` · range ${number(summary.low)} to ${number(summary.high)}`}</>} /><MetricReading value={<>{number(summary.arousalMedian)}</>} label={<>median arousal · {summary.arousalRated} ratings{summary.arousalLow === null ? '' : ` · range ${number(summary.arousalLow)} to ${number(summary.arousalHigh)}`}</>} /></> : <><MetricReading value={<>{number(summary.median)}</>} label={<>median {settings.feelings[0] ?? 'intensity'} · {summary.rated} ratings</>} /><MetricReading value={<>{summary.low === null ? '—' : `${number(summary.low)} to ${number(summary.high)}`}</>} label={<>reported range</>} /></>}
      </div></DisclosureRow>
      {settings.metric === 'mood' && (summary.mixed || summary.unsure) ? <PrintedNote size="caption" className={styles.subtle}>{summary.mixed} mixed · {summary.unsure} not sure. These pages have no numeric coordinates.</PrintedNote> : null}
      {!matching.length ? <PrintedNote size="caption" className={styles.subtle}>{entries.length ? 'No entries match this period and these filters. Try All time or reset the view.' : 'Write your first journal page. Mood and feelings are optional; your words can be enough.'}</PrintedNote> : null}
      <DisclosureRow title="Focus & compare" description={focusCount ? `${focusCount} active filters` : 'Feelings, intensity, needs, tags, and periods'}>
        <form className={styles.focusControls} aria-label="Filter journal history" onSubmit={(event) => event.preventDefault()}>
          <div className={styles.search}><SearchField label="Search journal" value={settings.query} placeholder="Words in reflections, feelings, needs or tags" onChange={(event) => patch({ query: event.target.value })} /></div>
          <label><FieldCaption>Feeling in entry</FieldCaption><SelectField aria-label="Filter feeling" value={settings.feelingFilter} onChange={(event) => patch({ feelingFilter: event.target.value })}><option value="">Any feeling</option>{options.feelings.map((feeling) => <option key={feeling}>{feeling}</option>)}</SelectField></label>
          <label><FieldCaption>Need</FieldCaption><SelectField aria-label="Need" value={settings.need} onChange={(event) => patch({ need: event.target.value })}><option value="">Any need</option>{options.needs.map((slug) => <option key={slug} value={slug}>{needsBySlug.get(slug)?.title ?? slug}</option>)}</SelectField></label>
          <label><FieldCaption>Tag</FieldCaption><SelectField aria-label="Tag" value={settings.tag} onChange={(event) => patch({ tag: event.target.value })}><option value="">Any tag</option>{options.tags.map((tag) => <option key={tag}>{tag}</option>)}</SelectField></label>
          <label><FieldCaption>Minimum intensity</FieldCaption><SelectField aria-label="Minimum intensity" value={settings.minIntensity} onChange={(event) => patch({ minIntensity: Number(event.target.value), maxIntensity: Math.max(settings.maxIntensity, Number(event.target.value)) })}>{Array.from({ length: 10 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</SelectField></label>
          <label><FieldCaption>Maximum intensity</FieldCaption><SelectField aria-label="Maximum intensity" value={settings.maxIntensity} onChange={(event) => patch({ maxIntensity: Number(event.target.value), minIntensity: Math.min(settings.minIntensity, Number(event.target.value)) })}>{Array.from({ length: 10 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</SelectField></label>
          <PrintedNote size="caption" className={styles.subtle}>Intensity filters keep entries with a reported rating in this range for a plotted feeling, or any feeling in the mood view.</PrintedNote>
          <label className={styles.check}><CheckField checked={settings.comparison} onChange={(event) => patch({ comparison: event.target.checked })} /><PrintedNote as="span">Compare with the previous equal-length period</PrintedNote></label>
          <Action type="button" onClick={() => { setReturnView(null); setViewport(null); setSelectedDay(null); setSettings(defaultHistorySettings(entries)); setFeedback('View reset to recent activity.'); }}>Reset view</Action>
        </form>
      </DisclosureRow>
      {focusCount ? <div className={styles.activeFilters} aria-label="Active history filters">{settings.query ? <WordLabel>Search: {settings.query}</WordLabel> : null}{settings.feelingFilter ? <WordLabel>Feeling: {settings.feelingFilter}</WordLabel> : null}{settings.need ? <WordLabel>Need: {needsBySlug.get(settings.need)?.title ?? settings.need}</WordLabel> : null}{settings.tag ? <WordLabel>Tag: #{settings.tag}</WordLabel> : null}{settings.minIntensity !== 1 || settings.maxIntensity !== 10 ? <WordLabel>Intensity: {settings.minIntensity}–{settings.maxIntensity}</WordLabel> : null}<Action type="button" onClick={() => patch({ query: '', feelingFilter: '', need: '', tag: '', minIntensity: 1, maxIntensity: 10 })}>Clear filters</Action></div> : null}
      {settings.comparison ? <section className={styles.comparison} aria-label="Period comparison"><SectionHeading as="h3">Same length, earlier period</SectionHeading><PrintedNote size="caption">{priorDates} · earlier points are aligned by day of period and shown with lighter dashed lines.</PrintedNote><div className={styles.tableScroll}><table><PrintedNote as="caption" size="caption">Matching entries under the same filters</PrintedNote><thead><tr><th scope="col">Measure</th><th scope="col">Current</th><th scope="col">Previous</th></tr></thead><tbody>
        <tr><th scope="row">Entries</th><td>{summary.entries}</td><td>{priorSummary.entries}</td></tr><tr><th scope="row">Days with entries</th><td>{summary.loggedDays} / {range.days}</td><td>{priorSummary.loggedDays} / {range.days}</td></tr>
        {settings.metric === 'frequency' ? <tr><th scope="row">Mentions / entries</th><td>{summary.mentioned} / {summary.entries}</td><td>{priorSummary.mentioned} / {priorSummary.entries}</td></tr> : settings.metric === 'mood' ? <><tr><th scope="row">Median pleasantness</th><td>{number(summary.median)} · {summary.rated} ratings</td><td>{number(priorSummary.median)} · {priorSummary.rated} ratings</td></tr><tr><th scope="row">Median arousal</th><td>{number(summary.arousalMedian)} · {summary.arousalRated} ratings</td><td>{number(priorSummary.arousalMedian)} · {priorSummary.arousalRated} ratings</td></tr></> : <><tr><th scope="row">Median · first series</th><td>{number(summary.median)} · {summary.rated} ratings</td><td>{number(priorSummary.median)} · {priorSummary.rated} ratings</td></tr><tr><th scope="row">Reported range</th><td>{summary.low === null ? '—' : `${number(summary.low)} to ${number(summary.high)}`}</td><td>{priorSummary.low === null ? '—' : `${number(priorSummary.low)} to ${number(priorSummary.high)}`}</td></tr></>}
      </tbody></table></div></section> : null}
    {(!isSingleDay || (!returnView && (settings.period === 'all' || settings.period === 'recent'))) ? <DisclosureRow variant="card" title="Journal entries" description={`${matching.length} pages in this view · open a page in the Journal`} defaultOpen={!entries.length}>
      <label className={styles.sort}><FieldCaption>Sort</FieldCaption><SelectField aria-label="Sort" value={settings.sort} onChange={(event) => patch({ sort: event.target.value as HistorySettings['sort'] })}><option value="newest">Newest</option><option value="oldest">Oldest</option><option value="highest">Highest plotted rating</option><option value="lowest">Lowest plotted rating</option></SelectField></label>
      <div className={styles.entryList}>{visibleEntries.map((entry) => entryButton(entry, true))}</div>
      {!visibleEntries.length ? <PrintedNote size="caption" className={styles.subtle}>{entries.length ? 'No matching entries.' : 'No entries yet.'}</PrintedNote> : null}
    </DisclosureRow> : null}
    <DisclosureRow variant="card" title="Context notes" description="Mark dates you want to remember">
      <label className={styles.check}><CheckField checked={settings.showAnnotations} onChange={(event) => patch({ showAnnotations: event.target.checked })} /><PrintedNote as="span">Show context markers on the graph</PrintedNote></label>
      <form className={styles.annotationForm} onSubmit={(event) => { event.preventDefault(); addAnnotation(); }}><label><FieldCaption>Date</FieldCaption><Field type="date" required value={annotationDate} onChange={(event) => setAnnotationDate(event.target.value)} /></label><label><FieldCaption>Note</FieldCaption><Field aria-label="Context note" required maxLength={160} placeholder="A change, event, or session" value={annotationLabel} onChange={(event) => setAnnotationLabel(event.target.value)} /></label><Action type="submit">Add note</Action></form>
      {annotationError ? <Notice tone="error">{annotationError}</Notice> : null}
      <PrintedNote size="caption" className={styles.subtle}>Context can help you explore a pattern. A shared date does not establish what caused a change.</PrintedNote>
      {annotations.length ? <ul className={styles.annotations}>{[...annotations].sort((a, b) => a.date.localeCompare(b.date)).map((annotation) => <PrintedRow as="li" key={annotation.id}><PrintedNote as="span"><time>{annotation.date}</time> · {annotation.label}</PrintedNote><Action type="button" aria-label={`Remove context note: ${annotation.label}`} onClick={() => { try { setAnnotations(writeHistoryAnnotations(annotations.filter((item) => item.id !== annotation.id))); } catch { setAnnotationError('The note could not be removed.'); } }}>Remove</Action></PrintedRow>)}</ul> : null}
    </DisclosureRow>
    <DisclosureRow variant="card" title="How to read this history" description="Scales, gaps, and recorded moments">
      <div className={styles.methods}><PrintedNote>Valence describes how unpleasant (−5) or pleasant (+5) a moment felt. Arousal describes activation or energy, from very low (−5) to very high (+5). They are separate from the strength of a named feeling. Mixed feelings and Not sure do not become neutral scores.</PrintedNote><PrintedNote>The two lines share the same −5 to +5 scale. Older pages may have valence without arousal; those pages remain valid and contribute no arousal point.</PrintedNote><PrintedNote>Feeling intensity uses the 1–10 ratings you entered for each feeling. A feeling that was not selected has no intensity measurement. Older labels without a recorded intensity stay visible as unscored pages.</PrintedNote><PrintedNote>Feeling frequency counts mentions in the entries that match your filters. Daily percentages use each day’s logged entries as their denominator. No entries means no measurement.</PrintedNote><PrintedNote>Broader periods use daily, weekly or monthly means of available ratings; those averages can conceal variation between entries. Select a day to see the original recorded moments and a written range when ratings varied. Entry-count labels include unrated entries. A one-day view plots those moments separately. Solid or dashed lines connect nearby recorded points; faint dotted connections span gaps of eight to thirty days. Longer gaps remain disconnected. The overview marks recorded days, including entries without ratings, and the outlined window controls the graph.</PrintedNote><PrintedNote>These are recorded moments, not a continuous measure of your life. More or fewer entries, missing dates, and changing what you choose to write can affect a comparison.</PrintedNote></div>
    </DisclosureRow>
    <DisclosureRow title="Journal preferences and backup">{journalSettings}</DisclosureRow>
    <Action type="button" onClick={() => { setIncludeText(false); setExportOpen(value => !value); }}>Print / export</Action>
    {feedback ? <Notice>{feedback}</Notice> : null}
    </section>}
    {exportOpen && <Surface as="section" material="printedSection" aria-label="Print or export history" className={styles.exportPanel} data-page-gesture-exclude>
      <div className={styles.controlHeading}><SectionHeading as="h3">Print or export history</SectionHeading><Action material="quiet" size="icon" aria-label="Close Print or export history" onClick={() => setExportOpen(false)}><LineIcon name="close" /></Action></div>
      <div className={`${styles.exportBody}`}><PrintedNote>{currentDates} · {matching.length} matching entries. The current measure, date range, and filters are included.</PrintedNote><label className={styles.check}><CheckField checked={includeText} onChange={(event) => setIncludeText(event.target.checked)} /><PrintedNote as="span">Include written reflections</PrintedNote></label><PrintedNote as="small" size="caption">Off by default. Choose what you want to bring to a session or keep for yourself.</PrintedNote><div className={styles.exportActions}><Action type="button" onClick={exportCsv}>Download CSV</Action><Action type="button" onClick={() => window.print()}>Print graph & recap</Action></div><div className={styles.printReport} data-history-print>
        <h2>allneeds.app · Emotional history</h2><p>{currentDates}</p><p>{settings.metric === 'mood' ? 'Pleasantness & arousal' : settings.metric === 'intensity' ? 'Feeling intensity' : 'Feeling frequency'} · {historyGrouping(settings, range) === 'entry' ? 'Each entry' : historyGrouping(settings, range) === 'month' ? 'Monthly' : historyGrouping(settings, range) === 'week' ? 'Weekly' : 'Daily'}{settings.metric !== 'mood' ? ` · ${settings.feelings.join(', ')}` : ''} · {matching.length} entries · {summary.loggedDays}/{range.days} days with entries</p>
        <HistoryChart printMode series={series} previousSeries={previousSeries} entries={matching} settings={settings} range={range} annotations={annotations} onSelect={() => {}} onSelectDay={() => {}} />
        <p>{settings.metric === 'frequency' ? `${summary.mentioned}/${summary.entries} entries mention ${settings.feelings[0] ?? 'the selected feeling'}.` : settings.metric === 'mood' ? `Median pleasantness ${number(summary.median)} · ${summary.rated} ratings; median arousal ${number(summary.arousalMedian)} · ${summary.arousalRated} ratings.` : `Median ${number(summary.median)} · ${summary.rated} ratings · range ${number(summary.low)} to ${number(summary.high)}.`}</p>
        <p>Filters: {settings.query || 'no text filter'}; feeling {settings.feelingFilter || 'any'}; need {settings.need || 'any'}; tag {settings.tag || 'any'}; intensity {settings.minIntensity}–{settings.maxIntensity}.</p>
        {settings.comparison ? <p>Previous {priorDates}: {priorSummary.entries} entries; {priorSummary.loggedDays}/{range.days} days; {settings.metric === 'frequency' ? `${priorSummary.mentioned}/${priorSummary.entries} mentions.` : settings.metric === 'mood' ? `median pleasantness ${number(priorSummary.median)}; median arousal ${number(priorSummary.arousalMedian)}.` : `median ${number(priorSummary.median)}, ${priorSummary.rated} ratings.`}</p> : null}
        {settings.showAnnotations ? annotations.filter((item) => Date.parse(`${item.date}T12:00:00`) >= range.start && Date.parse(`${item.date}T12:00:00`) < range.end).map((item) => <p key={item.id}>{item.date}: {item.label}</p>) : null}
        <p>Self-reported moments. Missing ratings are not zero; missing days are not neutral. Frequency counts mentions, not proof of absence.</p>
        {includeText ? matching.map((entry) => <article key={entry.id}><h3>{formatJournalDate(journalDate(entry))}</h3><p className={styles.printReflection}>{entry.notes}</p></article>) : null}
      </div></div>
    </Surface>}
      {returnView ? <div className={styles.dayNavigation}><Action type="button" aria-label="Back to all days" onClick={backToPeriod}><LineIcon name="back" />All days</Action><PrintedNote as="span">{currentDates}</PrintedNote></div> : null}
      <HistoryChart series={series} previousSeries={previousSeries} entries={matching} settings={settings} range={range} annotations={annotations} onSelect={selectPoints} onSelectDay={drillIntoDay} onViewChange={changeViewport} onSelectPeriod={drillIntoPeriod} hiddenSeries={hiddenSeries} onToggleSeries={toggleSeries} selectedDay={isSingleDay ? undefined : activeDay ?? undefined} />
      <HistoryOverview entries={entries} fullRange={fullRange} range={range} onChange={overviewChange} />
      {activeDay && !returnView && <Surface as="section" material="printedSection" className={styles.dayPreview} aria-label="Selected day summary">
        <Action type="button" className={styles.dayPreviewAction} material="command" onClick={() => selectedRecords.length === 1 ? onOpenEntry(selectedRecords[0]!.id) : isSingleDay ? setSelection({ ids: selectedRecords.map(entry => entry.id), label: new Date(activeDay + 'T12:00:00').toLocaleDateString() }) : drillIntoDay(activeDay)}>
          <CommandCopy title={new Date(activeDay + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', day: 'numeric' })} description={`${selectedRecords.length} ${selectedRecords.length === 1 ? 'entry' : 'entries'}${selectedRecords.length > 1 && settings.metric !== 'frequency' ? ' · averages' : ''}`} />
          <span className={styles.previewScores}>{selectedScores.map(({name, value}, index) => <PlotReading key={name} index={index} label={name + ': ' + (value === null ? 'not recorded' : formatScore(value))} value={value === null ? '—' : settings.metric === 'frequency' ? Math.round(value) + '%' : formatScore(value)}/>)}</span>
          <LineIcon name="forward" />
        </Action>
      </Surface>}
      {!isSingleDay && !returnView && (periodFeelings.length > 0 || periodNeeds.length > 0) && <div className={styles.periodWords} aria-label="Most mentioned words in this view">
        {periodFeelings.length > 0 && <div><PrintedNote as="small" size="caption">Feelings</PrintedNote><PrintedNote as="span" size="caption">{periodFeelings.join(' · ')}</PrintedNote></div>}
        {periodNeeds.length > 0 && <div><PrintedNote as="small" size="caption">Needs</PrintedNote><PrintedNote as="span" size="caption">{periodNeeds.map(slug => needsBySlug.get(slug)?.title ?? slug).join(' · ')}</PrintedNote></div>}
      </div>}
      {isSingleDay && (returnView || settings.period !== 'all') ? <Surface as="section" material="printedSection" className={styles.dayEntries} aria-label="Entries on selected day"><header><SectionHeading as="h3">{matching.length} {matching.length === 1 ? 'entry' : 'entries'} · {currentDates}</SectionHeading></header>{dayRanges.length ? <div className={styles.dayRanges} aria-label="Recorded rating ranges">{dayRanges.map(({ name, low, high, rated }) => <PrintedNote key={name} size="caption"><strong>{name}:</strong> {formatScore(low)} to {formatScore(high)} across {rated} recorded ratings</PrintedNote>)}</div> : null}{selectedFeelings.length > 0 && <div className={styles.previewWords} aria-label="Recorded feelings"><PrintedNote as="small" size="caption">Feelings</PrintedNote>{selectedFeelings.map(word => <WordLabel key={word}>{word}</WordLabel>)}</div>}{selectedNeeds.length > 0 && <div className={styles.previewWords} aria-label="Recorded needs"><PrintedNote as="small" size="caption">Needs</PrintedNote>{selectedNeeds.map(slug => <WordLabel key={slug}>{needsBySlug.get(slug)?.title ?? slug}</WordLabel>)}</div>}<div className={styles.entryList}>{visibleEntries.map((entry) => entryButton(entry, true))}</div>{!matching.length ? <PrintedNote size="caption" className={styles.subtle}>No entries match these filters in this time window.</PrintedNote> : null}</Surface> : null}
      {selection ? <Surface as="section" material="printedSection" className={styles.selection} aria-label="Selected graph entries"><header><SectionHeading as="h3">{selection.label}</SectionHeading><Action type="button" onClick={() => setSelection(null)}>Dismiss</Action></header><PrintedNote size="caption">{selection.ids.length} {selection.ids.length === 1 ? 'page' : 'pages'} at this part of the graph.</PrintedNote><div className={styles.selectionList}>{entries.filter((entry) => selection.ids.includes(entry.id)).map((entry) => entryButton(entry))}</div></Surface> : null}



    </EInkDisplay>
    {latestEntry && <nav className={styles.pageTurn} aria-label="Journal pages"><Action type="button" material="quiet" size="icon" aria-label="Turn to older journal page" onClick={() => onOpenEntry(latestEntry.id)}><LineIcon name="back" /></Action><PrintedNote as="span">{formatJournalDate(journalDate(latestEntry))}</PrintedNote></nav>}
  </PageTurnSurface>;
}
