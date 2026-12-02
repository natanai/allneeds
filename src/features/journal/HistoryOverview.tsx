import { useMemo, useRef, type PointerEvent, type KeyboardEvent } from 'react';
import { addDays, dateKey, parseDay, type DateWindow } from './historyModel';
import { journalDate, type JournalRecord } from './journalRepository';
import { MIN_VISIBLE_MS, visibleWindow } from './historyViewport';
import styles from './HistoryWorkspace.module.css';

type Props = { entries: JournalRecord[]; fullRange: DateWindow; range: DateWindow; onChange: (range: DateWindow) => void };
type Drag = { pointer: number; x: number; y: number; start: number; end: number; domainStart: number; domainEnd: number; width: number; mode: 'start'|'end'|'move'|'jump'; moved: boolean };
const clamp = (value:number,min:number,max:number) => Math.max(min,Math.min(max,value));
export function HistoryOverview({entries,fullRange,range,onChange}:Props) {
  const drag = useRef<Drag|null>(null);
  const domainStart = drag.current?.domainStart ?? Math.min(fullRange.start,range.start);
  const domainEnd = drag.current?.domainEnd ?? Math.max(fullRange.end,range.end);
  const duration = domainEnd-domainStart;
  const percent = (time:number) => clamp((time-domainStart)/duration*100,0,100);
  const start = percent(range.start), end = percent(range.end);
  const days = useMemo(() => {
    const counts = new Map<number,number>();
    entries.forEach(entry => {const day = parseDay(dateKey(journalDate(entry))); if(day!==null) counts.set(day,(counts.get(day)??0)+1);});
    return [...counts].map(([day,count]) => ({time:day+(addDays(day,1)-day)/2,count}));
  },[entries]);
  const update = (d:Drag, dx:number) => {
    const delta = dx/d.width*(d.domainEnd-d.domainStart);
    const minimum = Math.min(MIN_VISIBLE_MS,d.domainEnd-d.domainStart);
    const span=d.end-d.start;
    if(d.mode==='start') onChange(visibleWindow(clamp(d.start+delta,d.domainStart,d.end-minimum),d.end));
    else if(d.mode==='end') onChange(visibleWindow(d.start,clamp(d.end+delta,d.start+minimum,d.domainEnd)));
    else {
      const first=clamp(d.start+delta,d.domainStart,d.domainEnd-span);
      onChange(visibleWindow(first,first+span));
    }
  };
  const down = (event:PointerEvent<HTMLDivElement>) => {
    if(drag.current || (event.pointerType==='mouse' && event.button!==0)) return;
    const box=event.currentTarget.getBoundingClientRect();
    const px=event.clientX-box.left, a=start/100*box.width,b=end/100*box.width;
    const handle=(event.target as HTMLElement).closest<HTMLElement>('[data-overview-handle]')?.dataset.overviewHandle;
    const nearStart=Math.abs(px-a)<=12,nearEnd=Math.abs(px-b)<=12;
    const mode=handle==='start'||handle==='end'?handle:nearStart&&nearEnd?(Math.abs(px-a)<Math.abs(px-b)?'start':'end'):nearStart?'start':nearEnd?'end':px>=a&&px<=b?'move':'jump';
    drag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,start:range.start,end:range.end,domainStart,domainEnd,width:box.width,mode,moved:false};
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event:PointerEvent<HTMLDivElement>) => {
    const d=drag.current; if(!d||d.pointer!==event.pointerId)return;
    const dx=event.clientX-d.x,dy=event.clientY-d.y;
    if(!d.moved && Math.abs(dy)>Math.abs(dx)&&Math.abs(dy)>8){drag.current=null;return;}
    if(!d.moved&&Math.abs(dx)<5)return;
    d.moved=true;
    if(d.mode==='jump'){
      const box=event.currentTarget.getBoundingClientRect(),span=d.end-d.start;
      const time=d.domainStart+(d.x-box.left)/d.width*(d.domainEnd-d.domainStart);
      d.start=clamp(time-span/2,d.domainStart,d.domainEnd-span);d.end=d.start+span;d.mode='move';
    }
    update(d,dx);
  };
  const finish=(event:PointerEvent<HTMLDivElement>,cancel=false)=>{
    const d=drag.current;if(!d||d.pointer!==event.pointerId)return;
    drag.current=null;
    if(!cancel&&!d.moved&&d.mode==='jump'){
      const box=event.currentTarget.getBoundingClientRect(),span=d.end-d.start;
      const time=d.domainStart+(event.clientX-box.left)/d.width*(d.domainEnd-d.domainStart);
      const first=clamp(time-span/2,d.domainStart,d.domainEnd-span);
      onChange(visibleWindow(first,first+span));
    }
    if(event.currentTarget.hasPointerCapture(event.pointerId))event.currentTarget.releasePointerCapture(event.pointerId);
  };
  const key=(event:KeyboardEvent<HTMLButtonElement>,mode:'start'|'end')=>{
    const step=Math.max(MIN_VISIBLE_MS,Math.min(86400000,(range.end-range.start)/10));
    const dir=event.key==='ArrowLeft'||event.key==='ArrowDown'?-1:event.key==='ArrowRight'||event.key==='ArrowUp'?1:0;
    if(!dir&&event.key!=='Home'&&event.key!=='End')return;
    event.preventDefault();
    const min=Math.min(MIN_VISIBLE_MS,duration);
    if(event.shiftKey&&dir){const span=range.end-range.start, first=clamp(range.start+step*dir,domainStart,domainEnd-span);onChange(visibleWindow(first,first+span));return;}
    if(mode==='start')onChange(visibleWindow(clamp(event.key==='Home'?domainStart:event.key==='End'?range.end-min:range.start+step*dir,domainStart,range.end-min),range.end));
    else onChange(visibleWindow(range.start,clamp(event.key==='Home'?range.start+min:event.key==='End'?domainEnd:range.end+step*dir,range.start+min,domainEnd)));
  };
  const label=(time:number)=>new Date(time).toLocaleDateString(undefined,{month:'short',day:'numeric',year:'numeric'});
  return <div className={styles.overview} aria-label="Full journal timeline" data-page-gesture-exclude data-testid="history-overview">
    <div className={styles.overviewTrack} data-testid="history-overview-track" onPointerDown={down} onPointerMove={move} onPointerUp={event=>finish(event)} onPointerCancel={event=>finish(event,true)} onLostPointerCapture={()=>{drag.current=null;}}>
      <div className={styles.overviewRail}/>
      {days.map(({time,count})=><span key={time} className={styles.overviewMark} data-testid="history-overview-entry" data-day={dateKey(time)} style={{left:percent(time)+'%',height:Math.min(19,6+count*3)}}/>)}
      <div className={styles.overviewSelection} data-testid="history-overview-selection" data-start={range.start} data-end={range.end} style={{left:start+'%',width:(end-start)+'%'}}/>
      {(['start','end'] as const).map(mode=><button key={mode} type="button" role="slider" aria-label={mode==='start'?'Timeline start':'Timeline end'} aria-valuemin={Math.round(domainStart)} aria-valuemax={Math.round(domainEnd)} aria-valuenow={Math.round(mode==='start'?range.start:range.end)} aria-valuetext={label(mode==='start'?range.start:range.end-1)} data-overview-handle={mode} className={styles.overviewHandle} style={{left:clamp(mode==='start'?start:end,3,97)+'%'}} onKeyDown={event=>key(event,mode)} />)}
    </div>
    <div className={styles.overviewLabels}><span>{label(domainStart)}</span><span>{dateKey(domainEnd-1)===dateKey(new Date())?'Today':label(domainEnd-1)}</span></div>
  </div>;
}
