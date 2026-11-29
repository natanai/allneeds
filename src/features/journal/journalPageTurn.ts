import { type PointerEvent, useRef } from 'react';
import { journalDate, type JournalRecord } from './journalRepository';

export function orderedJournalPages(entries: JournalRecord[]) {
  return [...entries].sort((a,b) => journalDate(b).localeCompare(journalDate(a)) || b.id.localeCompare(a.id));
}

/** Right swipes go back in time; left swipes return towards the overview.
 * The graph and its controls own their own gestures. Never intercept text editing,
 * multi-touch, vertical scroll or a browser edge-back gesture. */
export function usePageTurn(older: () => void, newer?: () => void, enabled = true) {
  const start = useRef<{id:number;x:number;y:number}|null>(null);
  const excluded = (target: EventTarget|null) => target instanceof Element &&
    Boolean(target.closest('button,a,input,textarea,select,label,summary,[contenteditable],[data-page-gesture-exclude],[role="slider"]'));
  return {
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      start.current=null;
      if (!event.isPrimary) return;
      if (!enabled || event.pointerType === 'mouse' || excluded(event.target) || event.clientX < 22 || event.clientX > window.innerWidth-22) return;
      start.current={id:event.pointerId,x:event.clientX,y:event.clientY};
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const s=start.current;
      if (s && (s.id!==event.pointerId || (Math.abs(event.clientY-s.y)>20 && Math.abs(event.clientY-s.y)>Math.abs(event.clientX-s.x)))) start.current=null;
    },
    onPointerUp: (event: PointerEvent<HTMLElement>) => {
      const s=start.current; start.current=null;
      if (!enabled || !s || s.id!==event.pointerId) return;
      const dx=event.clientX-s.x,dy=event.clientY-s.y;
      if (Math.abs(dx)<48 || Math.abs(dx)<Math.abs(dy)*1.6) return;
      if (dx>0) older(); else newer?.();
    },
    onPointerCancel: () => { start.current=null; },
  };
}
