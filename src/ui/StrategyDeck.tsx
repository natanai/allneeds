import { useEffect, useRef, useState, type PointerEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Action, Readout, PrintedNote, LineIcon } from './primitives';
import { StrategyCard, StrategyCardTitle } from '../components/materials/StrategyCard';
import { ShuffleButton } from '../components/forms/ShuffleButton';
import styles from './StrategyDeck.module.css';
type DeckPointer = Pick<PointerEvent<HTMLDivElement>, 'pointerId'|'pointerType'|'button'|'target'|'currentTarget'|'clientX'|'clientY'|'timeStamp'|'preventDefault'>;
type DeckGesture = {
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastTime: number;
  velocityX: number;
  card: HTMLElement;
  previousCard: HTMLElement | null;
  nextCard: HTMLElement | null;
};

const DECK_EXIT_MS = 155;
const DECK_SPRING_MS = 190;
const DECK_FLICK_DISTANCE = 18;
const DECK_FLICK_VELOCITY = 0.32;
function clearDeckCardMotion(gesture: DeckGesture) {
  gesture.card.removeAttribute('data-dragging');
  gesture.card.removeAttribute('data-settling');
  gesture.card.style.removeProperty('transform');
  gesture.card.style.removeProperty('transform-origin');
  gesture.card.style.removeProperty('transition');
  gesture.card.style.removeProperty('opacity');
  gesture.previousCard?.style.removeProperty('z-index');
  gesture.nextCard?.style.removeProperty('z-index');
}


/** A cardstock deck owns direct manipulation, stacking and page navigation.
 * The feature supplies records and order, not a second deck renderer. */
export function StrategyDeck({list,count,activeIndex,onMove,children,fit=false}:{list:boolean;count:number;activeIndex:number;onMove:(offset:number)=>void;children:ReactNode;fit?:boolean}) {
  const deckGestureRef = useRef<DeckGesture | null>(null);
  const deckRef = useRef<HTMLDivElement>(null);
  // A long sheet can fill the viewport. Give it the folder's native vertical
  // scrolling so readers can reach the end without finding a page margin.
  const [tall, setTall] = useState(false);
  const scrollable = fit || tall;
  useEffect(() => {
    const deck = deckRef.current;
    if (!deck || fit || list) return;
    const measure = () => setTall(deck.offsetHeight > document.documentElement.clientHeight);
    const observer = new ResizeObserver(measure);
    observer.observe(deck);
    window.addEventListener('resize', measure);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [fit, list]);

  const nativeTouch = useRef<number | null>(null);
  const deckSettlingRef = useRef(false);
  const deckTimerRef = useRef<number | null>(null);
  useEffect(() => () => {
    if (deckTimerRef.current !== null) window.clearTimeout(deckTimerRef.current);
  }, []);
  const releaseDeckCapture = (event: DeckPointer, pointerId: number) => {
    if (event.currentTarget.hasPointerCapture(pointerId)) {
      event.currentTarget.releasePointerCapture(pointerId);
    }
  };

  const springDeckCardBack = (event: DeckPointer) => {
    const gesture = deckGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (scrollable && !gesture.card.hasAttribute('data-dragging')) { deckGestureRef.current = null; return; }

    deckGestureRef.current = null;
    deckSettlingRef.current = true;
    releaseDeckCapture(event, gesture.pointerId);
    gesture.previousCard?.style.removeProperty('z-index');
    gesture.nextCard?.style.removeProperty('z-index');
    gesture.card.removeAttribute('data-dragging');
    gesture.card.setAttribute('data-settling', 'true');
    gesture.card.style.transition = `transform ${DECK_SPRING_MS}ms cubic-bezier(.22,.78,.2,1), opacity ${DECK_SPRING_MS}ms ease`;
    gesture.card.style.removeProperty('transform');
    gesture.card.style.removeProperty('opacity');

    deckTimerRef.current = window.setTimeout(() => {
      clearDeckCardMotion(gesture);
      deckSettlingRef.current = false;
      deckTimerRef.current = null;
    }, DECK_SPRING_MS + 24);
  };

  const handleDeckPointerDown = (event: DeckPointer) => {
    if (list || count < 2 || deckSettlingRef.current || deckGestureRef.current
      || (event.pointerType === 'mouse' && event.button !== 0)) {
      return;
    }

    const target = event.target instanceof Element ? event.target : null;
    if (target?.closest('button, a, input, textarea, select, label')) return;

    const activeCard = target?.closest<HTMLElement>('[data-position="active"]') ?? null;
    if (!activeCard || !event.currentTarget.contains(activeCard)) return;

    const stack = activeCard.parentElement;
    const previousCard = stack?.querySelector<HTMLElement>('[data-position="prev"]') ?? null;
    const nextCard = stack?.querySelector<HTMLElement>('[data-position="next"]') ?? null;
    const now = event.timeStamp || performance.now();

    deckGestureRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastTime: now,
      velocityX: 0,
      card: activeCard,
      previousCard,
      nextCard,
    };

    if (scrollable) return; // wait for horizontal intent; vertical gestures remain native
    activeCard.setAttribute('data-dragging', 'true');
    activeCard.style.transition = 'none';
    activeCard.style.transformOrigin = '50% 82%';

    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Direct manipulation still works while the pointer remains over the deck.
    }

    event.preventDefault();
  };

  const handleDeckPointerMove = (event: DeckPointer) => {
    const gesture = deckGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;

    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (scrollable && !gesture.card.hasAttribute('data-dragging')) {
      if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) { deckGestureRef.current = null; return; }
      if (Math.abs(dx) < 8 || Math.abs(dx) <= Math.abs(dy)) return;
      gesture.card.setAttribute('data-dragging', 'true');
      gesture.card.style.transition = 'none';
      gesture.card.style.transformOrigin = '50% 82%';
      if (nativeTouch.current === null) {
        try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* best effort */ }
      }
    }
    const now = event.timeStamp || performance.now();
    const elapsed = Math.max(1, now - gesture.lastTime);
    gesture.velocityX = (event.clientX - gesture.lastX) / elapsed;
    gesture.lastX = event.clientX;
    gesture.lastTime = now;

    const width = Math.max(1, gesture.card.getBoundingClientRect().width);
    const rotation = Math.max(-5, Math.min(5, (dx / width) * 7));
    const verticalFollow = Math.max(-18, Math.min(18, dy * 0.16));
    gesture.card.style.transform = `translate3d(${dx}px, ${verticalFollow}px, 0) rotate(${rotation}deg) scale(1)`;

    if (dx >= 0) {
      if (gesture.previousCard) gesture.previousCard.style.zIndex = '2';
      if (gesture.nextCard) gesture.nextCard.style.zIndex = '1';
    } else {
      if (gesture.previousCard) gesture.previousCard.style.zIndex = '1';
      if (gesture.nextCard) gesture.nextCard.style.zIndex = '2';
    }

    event.preventDefault();
  };

  const handleDeckPointerUp = (event: DeckPointer) => {
    const gesture = deckGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId) return;
    if (scrollable && !gesture.card.hasAttribute('data-dragging')) { deckGestureRef.current = null; return; }

    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;
    const width = Math.max(1, gesture.card.getBoundingClientRect().width);
    const distanceThreshold = Math.min(64, Math.max(46, width * 0.17));
    const fastFlick = Math.abs(dx) >= DECK_FLICK_DISTANCE && Math.abs(gesture.velocityX) >= DECK_FLICK_VELOCITY;
    const shouldAdvance = (Math.abs(dx) >= distanceThreshold || fastFlick) && (!scrollable || Math.abs(dx) > Math.abs(dy));

    if (!shouldAdvance) {
      springDeckCardBack(event);
      return;
    }

    const offset = dx > 0 ? -1 : 1;
    const exitDirection = dx > 0 ? 1 : -1;
    const exitDistance = Math.max(event.currentTarget.clientWidth, width) * 1.12 * exitDirection;
    const verticalFollow = Math.max(-22, Math.min(22, dy * 0.16));

    deckGestureRef.current = null;
    deckSettlingRef.current = true;
    releaseDeckCapture(event, gesture.pointerId);
    gesture.card.removeAttribute('data-dragging');
    gesture.card.setAttribute('data-settling', 'true');
    gesture.card.style.transition = `transform ${DECK_EXIT_MS}ms cubic-bezier(.2,.72,.22,1), opacity ${DECK_EXIT_MS}ms ease`;
    gesture.card.style.transform = `translate3d(${exitDistance}px, ${verticalFollow}px, 0) rotate(${exitDirection * 5.5}deg) scale(.985)`;
    gesture.card.style.opacity = '0.18';

    deckTimerRef.current = window.setTimeout(() => {
      onMove(offset);
      window.requestAnimationFrame(() => {
        clearDeckCardMotion(gesture);
        deckSettlingRef.current = false;
        deckTimerRef.current = null;
      });
    }, DECK_EXIT_MS);

    event.preventDefault();
  };

  const handleDeckPointerCancel = (event: DeckPointer) => {
    if (!deckGestureRef.current) return;
    springDeckCardBack(event);
  };

  const handleDeckLostPointerCapture = (event: DeckPointer) => {
    const gesture = deckGestureRef.current;
    if (!gesture || gesture.pointerId !== event.pointerId || deckSettlingRef.current) return;
    springDeckCardBack(event);
  };

  const handleDeckKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (list || count < 2) return;
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      onMove(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      onMove(1);
    }
  };


  // On iOS a scroll container can cancel pointer events before a card claims
  // a horizontal gesture. Cancel only horizontal drags in a scrollable deck.
  useEffect(() => {
    const node = deckRef.current;
    if (!scrollable || list || count < 2 || !node) return;
    const adapt = (event: TouchEvent, touch: Touch): DeckPointer => ({
      pointerId: touch.identifier, pointerType: 'touch', button: 0,
      target: event.target ?? node, currentTarget: node, clientX: touch.clientX,
      clientY: touch.clientY, timeStamp: event.timeStamp,
      preventDefault: () => { if (event.cancelable) event.preventDefault(); },
    });
    const start = (event: TouchEvent) => {
      if (event.touches.length !== 1) {
        const previous = Array.from(event.touches).find(t => t.identifier === nativeTouch.current);
        if (previous) springDeckCardBack(adapt(event, previous));
        nativeTouch.current = null;
        return;
      }
      const touch = event.changedTouches[0];
      if (!touch) return;
      // A pointerdown can precede touchstart. It has not started dragging yet.
      if (deckGestureRef.current && !deckGestureRef.current.card.hasAttribute('data-dragging')) deckGestureRef.current = null;
      handleDeckPointerDown(adapt(event, touch));
      if (deckGestureRef.current?.pointerId === touch.identifier) nativeTouch.current = touch.identifier;
    };
    const move = (event: TouchEvent) => {
      const touch = Array.from(event.changedTouches).find(t => t.identifier === nativeTouch.current);
      if (!touch) return;
      if (!event.cancelable && deckGestureRef.current?.card.hasAttribute('data-dragging')) {
        springDeckCardBack(adapt(event, touch));
        return;
      }
      handleDeckPointerMove(adapt(event, touch));
    };
    const end = (event: TouchEvent) => {
      const touch = Array.from(event.changedTouches).find(t => t.identifier === nativeTouch.current);
      if (!touch) return;
      nativeTouch.current = null;
      if (event.type === 'touchcancel') springDeckCardBack(adapt(event, touch));
      else handleDeckPointerUp(adapt(event, touch));
    };
    node.addEventListener('touchstart', start, { passive: true });
    node.addEventListener('touchmove', move, { passive: false });
    node.addEventListener('touchend', end, { passive: false });
    node.addEventListener('touchcancel', end);
    return () => {
      node.removeEventListener('touchstart', start);
      node.removeEventListener('touchmove', move);
      node.removeEventListener('touchend', end);
      node.removeEventListener('touchcancel', end);
    };
  });

  const pointerOnly = (handler: (event: DeckPointer) => void) => (event: PointerEvent<HTMLDivElement>) => {
    if (scrollable && event.pointerType === 'touch' && nativeTouch.current !== null) return;
    handler(event);
  };

  return <div ref={deckRef} className={`${styles.deck} ${list?styles.list:''} ${fit?styles.fit:''} ${scrollable?styles.scrollable:''}`} data-ui-owner="StrategyDeck" data-ui-role="cardDeck" data-strategy-deck tabIndex={0} aria-label="Strategy card deck" onKeyDown={handleDeckKeyDown} onPointerDown={pointerOnly(handleDeckPointerDown)} onPointerMove={pointerOnly(handleDeckPointerMove)} onPointerUp={pointerOnly(handleDeckPointerUp)} onPointerCancel={pointerOnly(handleDeckPointerCancel)} onLostPointerCapture={pointerOnly(handleDeckLostPointerCapture)}>
    <div className={styles.stack}>{children}</div>
    {(!fit || count > 1) && <div className={styles.deckControls}><Action material="key" size="icon" onClick={()=>onMove(-1)} aria-label="Previous strategy">←</Action><Readout data-strategy-counter>{activeIndex+1} of {count}</Readout><Action material="key" size="icon" onClick={()=>onMove(1)} aria-label="Next strategy">→</Action></div>}
  </div>;
}

/** The same sheet, including its body and footer layout, wherever a strategy
 * is browsed as a deck. Only the caller's available actions differ. */
export function StrategyDeckCard({ title, description, contributor, citation, children, index, activeIndex, count, list, slug }: {
  title: string; description: string; contributor?: string; citation?: ReactNode;
  children: ReactNode; index: number; activeIndex: number; count: number; list: boolean; slug: string;
}) {
  const nextIndex = (activeIndex + 1) % count;
  const previousIndex = (activeIndex - 1 + count) % count;
  const position = index === activeIndex ? 'active' : index === nextIndex ? 'next' : index === previousIndex ? 'prev' : 'hidden';
  return <StrategyCard className={styles.strategyCard} data-position={position} data-strategy-slug={slug}
    aria-hidden={!list && position !== 'active' ? true : undefined} inert={!list && position !== 'active' ? true : undefined}>
    <StrategyCardTitle>{title}</StrategyCardTitle>
    <div className={styles.cardBody} data-deck-card-body><PrintedNote size="body">{description}</PrintedNote></div>
    {contributor ? <div className={styles.cardActions} aria-label="Strategy contributor"><PrintedNote as="span" size="caption">{contributor}</PrintedNote></div> : null}
    {citation ? <div className={styles.cardActions} aria-label="Strategy citation"><PrintedNote as="span" size="caption">{citation}</PrintedNote></div> : null}
    <div className={styles.cardActions}>{children}</div>
  </StrategyCard>;
}

export function StrategyDeckToolbar({ list, onShuffle, onToggle, compact = false }: { list: boolean; onShuffle: () => void; onToggle: () => void; compact?: boolean }) {
  const viewLabel = list ? 'View one at a time' : 'View all';
  return <div className={styles.deckHeader} data-compact={compact || undefined} aria-label="Strategy browsing controls">
    <ShuffleButton label="Shuffle strategy cards" onClick={onShuffle} />
    <Action type="button" material={compact ? 'key' : undefined} size={compact ? 'icon' : undefined} aria-label={viewLabel} title={compact ? viewLabel : undefined} aria-pressed={list} onClick={onToggle}>
      <LineIcon name={list ? 'stack' : 'list'} />{!compact && viewLabel}
    </Action>
  </div>;
}
