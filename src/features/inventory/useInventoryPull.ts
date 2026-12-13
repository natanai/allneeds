import { useRef, type MouseEvent, type PointerEvent } from 'react';

type Handle = 'flap' | 'paper' | 'returnPaper' | 'folder' | 'returnFolder';
type Press = {
  id: number;
  x: number;
  y: number;
  direction: number;
  moved: boolean;
  surface: HTMLElement;
  follow: boolean;
  limit: number;
};

// Only the small handles own vertical drags. Leave the lists, writing fields
// and card bodies to native scrolling and the existing horizontal card deck.
export function useInventoryPull(leather: boolean) {
  const press = useRef<Press | null>(null);
  const suppressClick = useRef<HTMLButtonElement | null>(null);

  return (handle: Handle, activate: () => void) => {
    function start(event: PointerEvent<HTMLButtonElement>) {
      if (!event.isPrimary || event.button !== 0 || press.current) return;
      const button = event.currentTarget;
      suppressClick.current = null;
      if (handle === 'folder' && !(event.target as Element).closest('[data-folder-grip]')) return;
      if (!leather && (handle === 'folder' || handle === 'paper' || event.pointerType === 'mouse')) return;
      const surface = handle === 'flap' ? button.closest<HTMLElement>('[data-case-flap]')
        : handle === 'returnFolder' ? button.closest<HTMLElement>('[data-open-folder-jacket]')
        : handle === 'returnPaper' ? button.form : button;
      if (!surface) return;
      const deck = handle === 'folder' && button.closest('[data-folder-deck]');
      const limit = deck ? Math.max(0, button.getBoundingClientRect().top - deck.getBoundingClientRect().top) : window.innerHeight;
      press.current = {
        id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, surface, limit,
        direction: handle === 'paper' || handle === 'folder' ? -1 : 1,
        follow: leather && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      };
      try { button.setPointerCapture(event.pointerId); } catch { /* Safari may have released the pointer. */ }
    }

    function track(event: PointerEvent<HTMLButtonElement>) {
      const p = press.current;
      if (!p || p.id !== event.pointerId) return;
      const dx = Math.abs(event.clientX - p.x);
      const distance = (event.clientY - p.y) * p.direction;
      if (Math.max(dx, Math.abs(distance)) > 9) p.moved = true;
      if (p.moved && p.follow && event.type === 'pointermove') {
        // Keep a lifted folder's name visible at the top of the stack.
        // Pulling farther reveals more of the jacket beneath the label.
        const pull = Math.max(0, distance);
        if (pull > dx) {
          p.surface.dataset.pulling = handle;
          p.surface.style.translate = `0 ${Math.min(p.limit, pull) * p.direction}px`;
          if (handle === 'folder' || handle === 'paper') p.surface.style.setProperty('--pull-length', `${pull}px`);
        } else reset(p.surface);
      }
      return distance >= 65 && distance > dx * 1.25;
    }

    function reset(surface: HTMLElement) {
      if (!surface.dataset.pulling) return;
      delete surface.dataset.pulling;
      surface.style.removeProperty('translate');
      surface.style.removeProperty('--pull-length');
    }

    function finish(event: PointerEvent<HTMLButtonElement>) {
      const p = press.current;
      if (!p || p.id !== event.pointerId) return;
      const commit = event.type === 'pointerup' && track(event);
      press.current = null;
      if (p.moved || event.type !== 'pointerup') suppressClick.current = event.currentTarget;
      reset(p.surface);
      if (commit) activate();
    }

    function click(event: MouseEvent<HTMLButtonElement>) {
      if (event.detail === 0 || suppressClick.current !== event.currentTarget) activate();
      suppressClick.current = null;
    }

    return { onPointerDown: start, onPointerMove: track, onPointerUp: finish,
      onPointerCancel: finish, onLostPointerCapture: finish, onClick: click };
  };
}
