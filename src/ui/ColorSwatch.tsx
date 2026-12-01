import { useRef, type PointerEvent } from 'react';

import { colorFromDrag, hexToHsl, type HslColor } from '../features/customizer/colorDrag';
import styles from './ColorSwatch.module.css';

type Drag = {
  pointer: number; x: number; y: number; hsl: HslColor; last: string; moved: boolean; restore: () => void;
};

export function ColorSwatch({ label, value, onChange, onCancel, compact=false }: {
  label: string; value: string; onChange: (hex: string) => void; onCancel?: () => void; compact?:boolean;
}) {
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  function start(event: PointerEvent<HTMLInputElement>) {
    const hsl = hexToHsl(value);
    if (event.button !== 0 || !hsl) return;
    suppressClick.current = false;
    drag.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, hsl, last: value,
      moved: false, restore: onCancel ?? (() => onChange(value)) };
  }
  function move(event: PointerEvent<HTMLInputElement>) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    const dx = event.clientX - current.x;
    const dy = event.clientY - current.y;
    if (!current.moved && Math.hypot(dx, dy) < 6) return;
    if (!current.moved) {
      current.moved = true;
      try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* Native picker owns simple taps. */ }
    }
    const next = colorFromDrag(current.hsl, dx, dy, event.shiftKey);
    if (next === current.last) return;
    current.last = next;
    onChange(next);
  }
  function finish(event: PointerEvent<HTMLInputElement>, commit: boolean) {
    const current = drag.current;
    if (!current || current.pointer !== event.pointerId) return;
    if (current.moved && !commit) current.restore();
    suppressClick.current = current.moved && commit;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
  }
  return <input className={styles.swatch} data-compact={compact ? "true" : undefined} data-ui-owner="ColorSwatch" data-ui-role="color" type="color" value={value} aria-label={label}
    onPointerDown={start} onPointerMove={move} onPointerUp={event => finish(event, true)} onPointerCancel={event => finish(event, false)}
    onClick={event => { if (suppressClick.current) { event.preventDefault(); suppressClick.current = false; } }}
    onChange={event => onChange(event.target.value.toUpperCase())} />;
}
