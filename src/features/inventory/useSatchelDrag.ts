import { useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type RefObject } from 'react';

const translate = (distance: number) => `translateY(${distance}px)`;

/** The flap moves the mounted case, leaving the backdrop and its page in place. */
export function useSatchelDrag(dialog: RefObject<HTMLElement | null>, close: () => void) {
  const start = useRef<{ pointer: number; x: number; y: number; offset: number } | null>(null);
  const moved = useRef(false);
  const settling = useRef<Animation | null>(null);

  useLayoutEffect(() => () => {
    settling.current?.cancel();
    settling.current = null;
  }, []);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    const bag = dialog.current;
    if (!bag || !event.isPrimary || event.button !== 0 || start.current) return;
    // Pick up a returning flap wherever it is, without jumping back to the top.
    let offset = 0;
    if (settling.current) {
      const top = bag.getBoundingClientRect().top;
      settling.current.cancel();
      settling.current = null;
      bag.style.transform = '';
      offset = Math.max(0, top - bag.getBoundingClientRect().top);
      bag.style.transform = translate(offset);
    }
    start.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, offset };
    moved.current = offset > 0;
    const handle = (event.target as Element).closest('button') ?? event.currentTarget;
    try { handle.setPointerCapture(event.pointerId); } catch { /* Safari may have released it already. */ }
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const origin = start.current;
    const bag = dialog.current;
    if (!bag || origin?.pointer !== event.pointerId) return;
    const dy = event.clientY - origin.y;
    if (!moved.current && Math.hypot(event.clientX - origin.x, dy) < 5) return;
    if (!moved.current) bag.setAttribute('data-pulling', '');
    moved.current = true;
    const distance = Math.max(0, origin.offset + dy);
    bag.style.transform = distance ? translate(distance) : '';
  }

  function finish(event: PointerEvent<HTMLElement>) {
    const origin = start.current;
    const bag = dialog.current;
    if (!bag || origin?.pointer !== event.pointerId) return;
    start.current = null;
    const dx = Math.abs(event.clientX - origin.x);
    const dy = origin.offset + event.clientY - origin.y;
    const cancelled = event.type !== 'pointerup';
    // A drag can return precisely to its starting point and still generate a click.
    moved.current ||= cancelled || Math.hypot(dx, dy) >= 5;
    const dismiss = !cancelled && dy >= 65 && dy > dx * 1.25;
    // A fast swipe can release before the first move event.
    if (dismiss && !bag.hasAttribute('data-pulling')) bag.setAttribute('data-pulling', '');
    const from = bag.style.transform || translate(0);
    const to = dismiss ? translate(window.innerHeight) : translate(0);
    bag.style.transform = dismiss ? to : '';
    function settled() {
      if (dismiss) close();
      else bag?.removeAttribute('data-pulling');
    }
    if (from === to || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      settled();
      return;
    }
    const animation = bag.animate([{ transform: from }, { transform: to }], {
      duration: dismiss ? 190 : 135, easing: 'cubic-bezier(.2,.7,.3,1)',
    });
    settling.current = animation;
    animation.onfinish = () => {
      if (settling.current !== animation) return;
      settling.current = null;
      settled();
    };
  }

  function onClick(event: MouseEvent<HTMLButtonElement>) {
    if (event.detail === 0 || !moved.current) close();
  }

  return {
    header: { onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish, onLostPointerCapture: finish },
    onClick,
  };
}
