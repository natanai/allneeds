import { useEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react';

function pressDuration(element: HTMLElement) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return 0;
  const value = Number.parseFloat(getComputedStyle(element).getPropertyValue('--shortcut-motion'));
  return Number.isFinite(value) ? Math.max(0, Math.min(180, value)) : 0;
}

/** One press lifecycle for the destination and the Customizer's live sample.
 * Pointer-down starts the key once. Click commits that same press, rather than
 * restarting a CSS :active animation. A canceled gesture never navigates. */
export function useShortcutPress<T extends HTMLElement>() {
  const [pressed, setPressed] = useState(false);
  const started = useRef<number | null>(null);
  const pointer = useRef<number | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);
  const release = useRef<ReturnType<typeof setTimeout> | null>(null);
  const committed = useRef(false);

  function clearRelease() {
    if (release.current !== null) clearTimeout(release.current);
    release.current = null;
  }
  function reset() {
    clearRelease();
    if (pending.current !== null) clearTimeout(pending.current);
    pending.current = null;
    started.current = null;
    pointer.current = null;
    committed.current = false;
    setPressed(false);
  }
  useEffect(() => () => {
    if (pending.current !== null) clearTimeout(pending.current);
    if (release.current !== null) clearTimeout(release.current);
  }, []);

  function begin() {
    if (started.current === null) {
      started.current = performance.now();
      setPressed(true);
    }
  }
  function onPointerDown(event: PointerEvent<T>) {
    if (!event.isPrimary || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || committed.current) return;
    clearRelease();
    pointer.current = event.pointerId;
    begin();
  }
  function onPointerUp(event: PointerEvent<T>) {
    if (pointer.current !== event.pointerId || committed.current) return;
    pointer.current = null;
    // A native click follows pointer-up. Retain the existing visual state
    // through that boundary, including touch-generated clicks on Safari.
    clearRelease();
    release.current = setTimeout(reset, 250);
  }
  function onPointerCancel(event: PointerEvent<T>) {
    if (pointer.current === event.pointerId && !committed.current) reset();
  }
  function onPointerLeave(event: PointerEvent<T>) {
    if (event.pointerType !== 'touch' && pointer.current === event.pointerId && !committed.current) reset();
  }

  function activate(event: MouseEvent<T>, onCommit?: () => void) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (committed.current) { event.preventDefault(); return; }
    const duration = pressDuration(event.currentTarget);
    if (!duration) {
      // The caller supplies the same completion action for links and buttons.
      // Reduced motion removes the wait, not the action.
      if (onCommit) event.preventDefault();
      try { onCommit?.(); } finally { reset(); }
      return;
    }
    if (onCommit) event.preventDefault();
    clearRelease();
    pointer.current = null;
    begin(); // Keyboard/assistive activation has no pointer-down.
    committed.current = true;
    const elapsed = performance.now() - (started.current ?? performance.now());
    const remaining = Math.max(0, duration - elapsed);
    const finish = () => {
      pending.current = null;
      // A rapid Back can retain this mounted Home during React's deferred
      // route transition. The press has finished; never depend on unmount
      // to rearm the destination or leave its caption pressed.
      try { onCommit?.(); } finally { reset(); }
    };
    if (remaining === 0) finish();
    else pending.current = setTimeout(finish, remaining);
  }

  return {
    activate,
    cancel: reset,
    handlers: { 'data-pressed': pressed, onPointerDown, onPointerUp, onPointerCancel, onPointerLeave },
  };
}
