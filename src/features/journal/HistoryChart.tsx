import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { Action } from '../../ui';
import { addDays, calendarDay, dateKey, historyGrouping, type DateWindow, type HistoryPoint, type HistorySeries, type HistorySettings } from './historyModel';
import { journalDate, type JournalRecord } from './journalRepository';
import { fingerSeparation, gestureHistory, panHistory, zoomHistory } from './historyViewport';
import type { HistoryAnnotation } from './historyRepository';
import styles from './HistoryWorkspace.module.css';

type Props = { series: HistorySeries[]; previousSeries?: HistorySeries[]; entries: JournalRecord[]; settings: HistorySettings; range: DateWindow; annotations: HistoryAnnotation[]; printMode?: boolean; onSelect: (ids: string[], label: string, aggregate: boolean) => void; onSelectDay: (day: string) => void; onViewChange?: (view: DateWindow) => void; selectedDay?: string; onSelectPeriod?: (start: number, end: number) => void; hiddenSeries?: string[]; onToggleSeries?: (name: string) => void };
export function HistoryChart({ series: currentSeries, previousSeries = [], entries, settings, range, annotations, printMode = false, onSelect, onSelectDay, onViewChange, selectedDay, onSelectPeriod, hiddenSeries = [], onToggleSeries }: Props) {
  const series = [...currentSeries, ...previousSeries];
  const ref = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const latestWindow = useRef(range);
  latestWindow.current = range;
  const contacts = useRef(new Map<number, { startX: number; startY: number; x: number; y: number }>());
  const gesture = useRef<{ window: DateWindow; startCenter: number; distance: number } | null>(null);
  const suppressPointerClick = useRef(false);
  const interactionActive = useRef(false);
  const [width, setWidth] = useState(printMode ? 760 : 700);
  useEffect(() => {
    if (!ref.current || printMode) return;
    const observer = new ResizeObserver(([entry]) => { if (entry) setWidth(Math.max(280, entry.contentRect.width)); });
    observer.observe(ref.current); return () => observer.disconnect();
  }, [printMode]);
  const grouping = historyGrouping(settings, range);
  const detail = grouping === 'entry';
  const broad = grouping === 'week' || grouping === 'month';
  const height = width < 500 ? 320 : 365, left = width < 500 ? 35 : 48, right = width - 14, top = printMode ? 28 : 16, bottom = height - 48;
  const min = settings.metric === 'mood' ? -5 : 0, max = settings.metric === 'frequency' ? 100 : settings.metric === 'mood' ? 5 : 10;
  const x = (time: number) => left + (time - range.start) / (range.end - range.start) * (right - left);
  const y = (value: number) => bottom - (value - min) / (max - min) * (bottom - top);
  const applyView = (next: DateWindow) => { latestWindow.current = next; onViewChange?.(next); };
  const plotWidth = right - left;
  const relativeX = (clientX: number) => {
    const box = svgRef.current?.getBoundingClientRect();
    return box?.width ? (clientX - box.left) * width / box.width - left : plotWidth / 2;
  };
  const contactSnapshot = () => {
    const points = [...contacts.current.values()];
    const center = points.reduce((sum, point) => sum + relativeX(point.x), 0) / (points.length || 1);
    const distance = points.length > 1 ? fingerSeparation(points[0]!, points[1]!) : 0;
    gesture.current = { window: latestWindow.current, startCenter: center, distance };
    points.forEach((point) => { point.startX = point.x; point.startY = point.y; });
  };
  const pointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (!onViewChange || (event.pointerType === 'mouse' && event.button !== 0)) return;
    if (!contacts.current.size) { suppressPointerClick.current = false; interactionActive.current = false; }
    contacts.current.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
    contactSnapshot();
    if (contacts.current.size > 1) interactionActive.current = true;
  };
  const pointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const point = contacts.current.get(event.pointerId);
    if (!point || !onViewChange || !gesture.current) return;
    point.x = event.clientX; point.y = event.clientY;
    const points = [...contacts.current.values()];
    if (points.length === 1) {
      const dx = point.x - point.startX, dy = point.y - point.startY;
      if (!interactionActive.current && (Math.abs(dx) < 7 || Math.abs(dy) > Math.abs(dx))) return;
      if (!interactionActive.current) { interactionActive.current = true; event.currentTarget.setPointerCapture(event.pointerId); }
      suppressPointerClick.current = true;
      applyView(panHistory(gesture.current.window, -dx / plotWidth));
    } else {
      if (!interactionActive.current) interactionActive.current = true;
      if (!event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.setPointerCapture(event.pointerId);
      suppressPointerClick.current = true;
      const center = points.reduce((sum, item) => sum + relativeX(item.x), 0) / points.length;
      const distance = fingerSeparation(points[0]!, points[1]!);
      applyView(gestureHistory(gesture.current.window, gesture.current.startCenter, center, gesture.current.distance, distance, plotWidth));
    }
  };
  const pointerEnd = (event: ReactPointerEvent<SVGSVGElement>) => {
    contacts.current.delete(event.pointerId);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    if (contacts.current.size) contactSnapshot();
    else { gesture.current = null; interactionActive.current = false; }
  };
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !onViewChange || printMode) return;
    const handleWheel = (event: WheelEvent) => {
      const isZoom = event.ctrlKey || event.metaKey;
      const isHorizontal = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY);
      if (!isZoom && !isHorizontal) return; // Vertical wheel continues to scroll the page.
      event.preventDefault();
      const old = latestWindow.current;
      if (isZoom) {
        const rect = svg.getBoundingClientRect();
        const anchor = rect.width ? ((event.clientX - rect.left) * width / rect.width - left) / plotWidth : .5;
        applyView(zoomHistory(old, Math.exp(event.deltaY * .008), anchor));
      } else {
        applyView(panHistory(old, (event.shiftKey ? event.deltaY : event.deltaX) / plotWidth));
      }
    };
    // iOS Safari can interpret two fingers with vertical movement as page zoom,
    // even while our pointer handlers are calculating the chart's pinch.
    // Block native zoom only for gestures originating inside this chart.
    // Single-finger vertical scrolling remains native and is never cancelled.
    const stopNativePinch = (event: Event) => {
      if (event.cancelable) event.preventDefault();
    };
    const stopMultiTouch = (event: TouchEvent) => {
      if (event.touches.length >= 2 && event.cancelable) event.preventDefault();
    };
    svg.addEventListener('wheel', handleWheel, { passive: false });
    svg.addEventListener('touchstart', stopMultiTouch, { passive: false });
    svg.addEventListener('touchmove', stopMultiTouch, { passive: false });
    svg.addEventListener('gesturestart', stopNativePinch, { passive: false });
    svg.addEventListener('gesturechange', stopNativePinch, { passive: false });
    return () => {
      svg.removeEventListener('wheel', handleWheel);
      svg.removeEventListener('touchstart', stopMultiTouch);
      svg.removeEventListener('touchmove', stopMultiTouch);
      svg.removeEventListener('gesturestart', stopNativePinch);
      svg.removeEventListener('gesturechange', stopNativePinch);
    };
  }, [onViewChange, printMode, width, plotWidth, left]);
  const format = (value: number) => settings.metric === 'frequency' ? `${Math.round(value)}%` : `${settings.metric === 'mood' && value > 0 ? '+' : ''}${Math.round(value * 10) / 10}`;
  // Earlier-period overlays are visual context, never shortcuts to pages outside this day.
  const all = currentSeries.flatMap((item, index) => hiddenSeries.includes(item.name) ? [] : item.points.map((point) => ({ point, index, name: item.name })));
  const dailyCounts = new Map<string, number>();
  entries.forEach((entry) => { const day = dateKey(journalDate(entry)); dailyCounts.set(day, (dailyCounts.get(day) ?? 0) + 1); });
  const countCandidates = [...dailyCounts].map(([day, count]) => {
    const midnight = new Date(`${day}T00:00:00`).getTime();
    const from = Math.max(midnight, range.start), to = Math.min(addDays(midnight, 1), range.end);
    return { day, count, center: x((from + to) / 2) };
  }).sort((a, b) => b.count - a.count || a.day.localeCompare(b.day));
  const plotted = new Set(currentSeries.flatMap(item => item.points.flatMap(point => point.entryIds)));
  const unscored = entries.filter((entry) => !plotted.has(entry.id));
  const missingGroups = new Map<string, JournalRecord[]>();
  unscored.forEach((entry) => { const day = dateKey(journalDate(entry)); missingGroups.set(day, [...(missingGroups.get(day) ?? []), entry]); });
  const choose = (point: HistoryPoint, name: string, clientX?: number) => {
    if (broad && point.periodStart !== undefined && point.periodEnd !== undefined && onSelectPeriod) {
      const bounds = ref.current?.getBoundingClientRect();
      const targetX = clientX === undefined || !bounds?.width ? x(point.time) : (clientX - bounds.left) / bounds.width * width;
      const selected = all.filter(item => item.name === name && item.point.periodStart !== undefined && item.point.periodEnd !== undefined)
        .reduce((best, item) => Math.abs(x(item.point.time) - targetX) < Math.abs(x(best.time) - targetX) ? item.point : best, point);
      if (selected.total === 1 && selected.entryIds.length === 1) onSelect(selected.entryIds, selected.label, false);
      else onSelectPeriod(selected.periodStart!, selected.periodEnd!);
      return;
    }
    if (!detail) {
      // Wide touch targets may overlap on compact 30/90-day charts. Use the tapped
      // horizontal position to resolve the nearest *logged day*, not DOM paint order.
      const bounds = ref.current?.getBoundingClientRect();
      const svgX = clientX === undefined || !bounds?.width ? x(point.time) : (clientX - bounds.left) / bounds.width * width;
      const days = [...dailyCounts.keys()];
      const selected = days.reduce((best, day) => Math.abs(x(new Date(`${day}T12:00:00`).getTime()) - svgX) < Math.abs(x(new Date(`${best}T12:00:00`).getTime()) - svgX) ? day : best, dateKey(point.time));
      const dayEntries = entries.filter(entry => dateKey(journalDate(entry)) === selected);
      if (dayEntries.length === 1) onSelect([dayEntries[0]!.id], point.label, false);
      else onSelectDay(selected);
      return;
    }
    // Exact timestamps and nearby marks can coincide. Offer all nearby pages rather than conceal one.
    const neighbors = all.filter((item) => Math.abs(x(item.point.time) - x(point.time)) <= 22 && Math.abs(y(item.point.value) - y(point.value)) <= 22);
    const ids = [...new Set(neighbors.flatMap((item) => item.point.entryIds))];
    onSelect(ids, `${name} · ${point.label} · ${format(point.value)}${settings.metric === 'frequency' ? ` (${point.count}/${point.total} entries mention it)` : ''}`, settings.metric === 'frequency' || ids.length > 1);
  };
  const ticks = Array.from({ length: 5 }, (_, i) => min + (max - min) * i / 4);
  const tickCount = width < 500 ? 3 : 5;
  const duration = range.end - range.start;
  const showHour = duration <= 36 * 3600000;
  const dateTicks = Array.from({ length: tickCount }, (_, i) => range.start + (duration - 1) * i / (tickCount - 1));
  const todayAtEnd = !showHour && dateKey(range.end - 1) === dateKey(new Date());
  const dateLabel = (time: number) => {
    const date = new Date(time);
    if (showHour) return dateKey(range.start) !== dateKey(range.end - 1)
      ? date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric' })
      : date.toLocaleTimeString(undefined, { hour: 'numeric' });
    return range.days > 365
      ? date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: '2-digit' })
      : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  };
  const barWidth = Math.max(3, Math.min(42, (right - left) / Math.max(1, range.days) * .65 / Math.max(1, series.length)));
  const shape = (index: number, cx: number, cy: number) => index === 1 ? <rect x={cx - 3} y={cy - 3} width={6} height={6} /> : index === 2 ? <path d={`M${cx},${cy - 3} l3,3 -3,3 -3,-3 Z`} /> : <circle cx={cx} cy={cy} r={3.2} />;

  return <div ref={ref} className={styles.chart} data-page-gesture-exclude data-testid="history-chart" data-history-grouping={grouping}>
    <svg ref={svgRef} className={onViewChange && !printMode ? styles.interactivePlot : undefined} width="100%" height={height} viewBox={`0 0 ${width} ${height}`} role="group" aria-label={`${settings.metric === 'mood' ? 'Valence and arousal, both minus 5 to plus 5' : settings.metric === 'intensity' ? 'Feeling intensity, 0 to 10' : 'Feeling mentions, percent of logged entries'} over time. Drag horizontally to move through time or pinch to zoom. Tap a day to explore its entries.`} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd} onClickCapture={(event) => { if (suppressPointerClick.current && event.detail) { event.preventDefault(); event.stopPropagation(); suppressPointerClick.current = false; } }}>
      {printMode && <text className={styles.axisTitle} x={left} y={14}>{settings.metric === 'mood' ? 'Pleasantness / arousal · −5 to +5' : settings.metric === 'intensity' ? 'Intensity · 0–10' : 'Entries mentioning feeling · %'}</text>}
      {ticks.map((value) => <g key={value}><line className={value === 0 && settings.metric === 'mood' ? styles.zeroLine : styles.gridLine} x1={left} x2={right} y1={y(value)} y2={y(value)} /><text className={styles.axisText} x={left - 9} y={y(value) + 4} textAnchor="end">{format(value)}</text></g>)}
      {dateTicks.map((time, i) => <g key={time}><line className={styles.gridLine} x1={x(time)} x2={x(time)} y1={top} y2={bottom} /><text className={styles.axisText} x={x(time)} y={bottom + 35} textAnchor={i === 0 ? 'start' : i === dateTicks.length - 1 ? 'end' : 'middle'}>{todayAtEnd && i === dateTicks.length - 1 ? 'Today' : dateLabel(time)}</text></g>)}
      {settings.showAnnotations ? annotations.filter((annotation) => {
        const time = new Date(`${annotation.date}T12:00:00`).getTime(); return time >= range.start && time < range.end;
      }).map((annotation) => <g key={annotation.id}><line className={styles.annotationLine} x1={x(new Date(`${annotation.date}T12:00:00`).getTime())} x2={x(new Date(`${annotation.date}T12:00:00`).getTime())} y1={top} y2={bottom} /><text className={styles.axisText} x={x(new Date(`${annotation.date}T12:00:00`).getTime())} y={top - 4} textAnchor="middle">◇<title>{annotation.date}: {annotation.label}</title></text></g>) : null}
      {selectedDay && countCandidates.some(item => item.day === selectedDay) && (() => {
        const cx = countCandidates.find(item => item.day === selectedDay)!.center;
        return <line className={styles.selectedCursor} x1={cx} x2={cx} y1={top} y2={bottom + 16} />;
      })()}
      {todayAtEnd && <line x1={right} x2={right} y1={top} y2={bottom+19} className={styles.todayLine}/>}
      {series.map((item, index) => !hiddenSeries.includes(item.name) && <g key={`${index}-${item.name}`} className={styles.series} data-series={index % Math.max(1, currentSeries.length)} data-previous={index >= currentSeries.length}>
        {settings.metric !== 'frequency' ? item.segments.filter((segment) => segment.length > 1).map((segment) => <path key={segment[0]!.id} className={styles.seriesLine} data-testid="history-series-line" data-series-name={item.name} fill="none" strokeDasharray={index >= currentSeries.length ? '4 6' : index === 1 ? '6 4' : index === 2 ? '2 5' : undefined} d={segment.map((point, i) => `${i ? 'L' : 'M'}${x(point.time)},${y(point.value)}`).join(' ')} />) : null}
        {settings.metric !== 'frequency' && item.segments.slice(1).map((segment, i) => {
          const a = item.segments[i]?.at(-1), b = segment[0];
          if (!a || !b || (b.firstDay ?? b.day) - (a.lastDay ?? a.day) > 30) return null;
          return <path key={b.id} className={styles.gapConnector} d={`M${x(a.time)},${y(a.value)}L${x(b.time)},${y(b.value)}`} fill="none" strokeDasharray="2 5" />;
        })}
        {item.points.map((point) => <g key={point.id}>
          {settings.metric === 'frequency' ? <rect x={x(point.time) + (index - (series.length - 1) / 2) * barWidth - barWidth / 2} y={y(point.value)} width={barWidth} height={Math.max(2, bottom - y(point.value))} fillOpacity={.32 + index * .12} /> : <>
            {shape(index % Math.max(1, currentSeries.length), x(point.time), y(point.value))}
          </>}
          {index < currentSeries.length && !printMode ? <rect className={styles.pointTarget} role="button" tabIndex={0} aria-label={`${item.name}: ${format(point.value)}, ${point.label}.${!detail && point.count > 1 && point.low !== point.high ? ` Reported range ${format(point.low)} to ${format(point.high)} across ${point.count} ratings.` : ''} ${detail || (point.total === 1 && point.entryIds.length === 1) ? 'Open journal entry' : `${point.total} entries; view ${broad ? 'period' : 'day'}`}`} x={x(point.time) - 22} y={y(point.value) - 22} width={44} height={44} onClick={(event) => choose(point, item.name, event.clientX)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(point, item.name); } }}><title>{item.name}: {format(point.value)} · {point.label}{!detail && point.count > 1 && point.low !== point.high ? ` · reported range ${format(point.low)} to ${format(point.high)}` : ''} · ${point.count}/${point.total} ${settings.metric === 'frequency' ? 'mention' : 'rating'} count</title></rect> : null}
        </g>)}
      </g>)}
      {missingGroups.size && detail ? <>
        <line className={styles.gridLine} x1={left} x2={right} y1={bottom + 15} y2={bottom + 15} />
        <text className={styles.axisText} x={left} y={bottom + 12}>Unscored pages</text>
        {[...missingGroups].map(([day, records]) => {
          const anchor = detail ? Date.parse(journalDate(records[0]!)) : new Date(`${day}T12:00:00`).getTime();
          const cx = x(Math.max(range.start, Math.min(range.end - 1, anchor))), cy = bottom + 17;
          return <g key={day}><path className={styles.missingMark} d={`M${cx - 4},${cy - 4} l8,8 M${cx - 4},${cy + 4} l8,-8`} /><rect className={styles.pointTarget} x={cx - 22} y={cy - 22} width={44} height={44} role="button" tabIndex={0} aria-label={`${records.length} unscored ${records.length === 1 ? 'page' : 'pages'} on ${day}. ${!detail ? 'View day' : 'Open journal'}`} onClick={() => !detail ? onSelectDay(day) : onSelect(records.map((entry) => entry.id), `Unscored pages · ${day}`, records.length > 1)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); if (!detail) onSelectDay(day); else onSelect(records.map((entry) => entry.id), `Unscored pages · ${day}`, records.length > 1); } }} /></g>;
        })}
      </> : null}
      {!detail && <line x1={left} x2={right} y1={bottom + 19} y2={bottom + 19} className={styles.densityBaseline} />}
      {!detail ? countCandidates.map(({ day, count, center }) => {
        const h = Math.min(18, 7 + count * 3);
        const bw = Math.max(1.5, Math.min(9, plotWidth / Math.max(range.days, 1) * .8));
        return <g key={day} className={styles.densityMark}>
          <rect data-testid="history-day-guide" data-day={day} data-anchor-x={center} x={center - bw / 2} y={bottom + 19 - h} width={bw} height={h} rx="1" className={styles.densityBar}/>
          {!printMode && <rect className={styles.pointTarget} x={center - Math.min(22, plotWidth / Math.max(range.days, 1) / 2)} y={bottom + 1} width={Math.max(4, Math.min(44, plotWidth / Math.max(range.days, 1)))} height={22} role="button" tabIndex={0} aria-label={`${count} journal ${count === 1 ? 'entry' : 'entries'} on ${day}. View day`} onClick={() => onSelectDay(day)} onKeyDown={event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onSelectDay(day); } }} />}
        </g>;
      }) : null}
      {!all.length ? <text className={styles.emptyChart} x={(left + right) / 2} y={(top + bottom) / 2} textAnchor="middle">{hiddenSeries.length && currentSeries.every(item => hiddenSeries.includes(item.name)) ? 'Select a measure below' : entries.length ? 'No numeric ratings in this view' : 'Your history will grow here'}</text> : null}
    </svg>
    <div className={styles.legend}>{currentSeries.map((item, index) => {
      const mark = <><i data-series={index} aria-hidden="true">{index === 1 ? '■ ┄' : index === 2 ? '◆ ⋯' : '● ━'}</i>{item.name}</>;
      return !printMode && onToggleSeries ? <Action key={item.name} material="quiet" aria-pressed={!hiddenSeries.includes(item.name)} onClick={() => onToggleSeries(item.name)} className={styles.legendToggle}>{mark}</Action> : <span key={item.name}>{mark}</span>;
    })}{previousSeries.length ? <span>┄ Previous period · lighter</span> : null}{!detail && settings.metric !== 'frequency' ? <span className="visually-hidden">Points = {grouping === 'month' ? 'monthly' : grouping === 'week' ? 'weekly' : 'daily'} averages</span> : null}</div>
    <p className={printMode ? styles.chartNote : 'visually-hidden'}>{detail ? 'Individual recorded moments · tap a point or entry to read its page.' : `${grouping === 'month' ? 'Monthly' : grouping === 'week' ? 'Weekly' : 'Daily'} averages · tap a point or entry-count bar to explore its recorded dates.`} {onViewChange && !printMode ? 'Drag sideways or pinch to explore time.' : ''}{settings.metric === 'frequency' ? ' Frequency shows mentions among logged entries.' : ''}{unscored.length ? ` ${unscored.length} unscored ${unscored.length === 1 ? 'page' : 'pages'} included in entry counts.` : ''}</p>
    <span className="visually-hidden">{settings.metric === 'mood' ? '−5 to +5. ' : ''}Dates are spaced by elapsed time. {range.days} calendar days, {new Set(entries.map((entry) => calendarDay(journalDate(entry)))).size} with logged entries.</span>
  </div>;
}
