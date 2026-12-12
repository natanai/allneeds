import { useEffect, useId, useLayoutEffect, useState } from 'react';
import { INVENTORY_ADDED_EVENT } from '../../features/inventory/inventoryRepository';
import satchelSprite from '../../assets/satchel-frames.webp';
import styles from './StorageCase.module.css';

const frames = [
  { pin: [66.4, 29.6], lining: '' },
  { pin: [63.8, 25.1], lining: '' },
  { pin: [67.1, 15.5], lining: '12,20 21,16 39,19 59,24 57,32 16,34' },
  { pin: [61.2, 10.1], lining: '12,12 25,8 48,9 65,16 70,27 61,30 16,32' },
] as const;
const frameStepMs = 45;
export const satchelOpenPreviewMs = 170;

/** A fixed-size photographic-style illustration with a real, upright number pin.
 * Only the graphic changes frame; the board never measures a different box. */
export function SatchelMark({ count, className = '', open = false, animateDeposits = false }: {
  count?: number; className?: string; open?: boolean; animateDeposits?: boolean;
}) {
  const id = useId().replace(/:/g, '');
  const [deposit, setDeposit] = useState<'idle' | 'opening' | 'paper' | 'closing'>('idle');
  useEffect(() => {
    if (!animateDeposits || open) { setDeposit('idle'); return; }
    let timers: number[] = [];
    const clear = () => { timers.forEach(timer => window.clearTimeout(timer)); timers = []; };
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const cancel = () => { clear(); setDeposit('idle'); };
    const add = () => {
      clear();
      if (motion.matches) { setDeposit('idle'); return; }
      setDeposit('opening');
      timers = [window.setTimeout(() => setDeposit('paper'), 185),
        window.setTimeout(() => setDeposit('closing'), 500),
        window.setTimeout(() => setDeposit('idle'), 685)];
    };
    window.addEventListener(INVENTORY_ADDED_EVENT, add);
    motion.addEventListener('change', cancel);
    return () => { clear(); window.removeEventListener(INVENTORY_ADDED_EVENT, add); motion.removeEventListener('change', cancel); };
  }, [animateDeposits, open]);
  const target = open || deposit === 'opening' || deposit === 'paper' ? frames.length - 1 : 0;
  const [frame, setFrame] = useState(target);
  useLayoutEffect(() => {
    if (frame === target) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (reduced.matches) {
      setFrame(target);
      return;
    }
    const timer = window.setTimeout(() => setFrame(current => current + Math.sign(target - current)), frameStepMs);
    const settle = () => { if (reduced.matches) setFrame(target); };
    reduced.addEventListener('change', settle);
    return () => {
      window.clearTimeout(timer);
      reduced.removeEventListener('change', settle);
    };
  }, [frame, target]);

  const digits = String(count ?? 0);
  const width = Math.min(42, Math.max(22, digits.length * 11 + 9));
  const activeFrame = frames[frame] ?? frames[0];
  const [pinX, pinY] = activeFrame.pin;
  const x = Math.min(pinX, 83 - width / 2);
  const y = Math.max(11, pinY);
  const art = <image href={satchelSprite} x={-frame * 84} y="0" width="336" height="72" />;
  return <svg viewBox="0 0 84 72" className={`${styles.satchelMark} ${className}`} data-satchel-mark={count !== undefined ? "" : undefined} data-satchel-icon={count === undefined ? "" : undefined}
    data-satchel-frame={frame} data-satchel-deposit={animateDeposits ? deposit : undefined} aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <clipPath id={id+'-frame'}><rect width="84" height="72" /></clipPath>
      <clipPath id={id+'-deposit'}><rect x="23" y="0" width="34" height="33" /></clipPath>
      <clipPath id={id+'-lining'}><polygon points={activeFrame.lining} /></clipPath>
      <filter id={id+'-leather'} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feFlood floodColor="var(--case-color)" result="pigment" />
        <feBlend in="pigment" in2="SourceGraphic" mode="color" result="tinted" />
        <feComposite in="tinted" in2="SourceGraphic" operator="in" />
      </filter>
      <filter id={id+'-cloth'} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feFlood floodColor="var(--lining)" result="pigment" />
        <feBlend in="pigment" in2="SourceGraphic" mode="color" result="tinted" />
        <feComposite in="tinted" in2="SourceGraphic" operator="in" />
      </filter>
    </defs>
    <g clipPath={`url(#${id}-frame)`}>
      <g filter={`url(#${id}-leather)`}>{art}</g>
      {activeFrame.lining && <g clipPath={`url(#${id}-lining)`}><g filter={`url(#${id}-cloth)`}>{art}</g></g>}
    </g>
    {deposit === 'paper' && <g clipPath={`url(#${id}-deposit)`} data-satchel-deposit-paper="">
      <g className={styles.depositPaper}>
        <rect x="31" y="3" width="20" height="25" rx="1" fill="var(--folder-paper)" stroke="var(--folder-ink)" strokeWidth=".65" />
        <path d="M35 9h12m-12 5h10m-10 5h12" stroke="var(--folder-ink)" strokeWidth=".8" opacity=".75" />
      </g>
    </g>}
    {count !== undefined && <g transform={`translate(${x} ${y})`} data-satchel-pins={digits}>
      <rect x={-width/2} y="-9" width={width} height="21" rx="10" fill="var(--case-shade)" />
      <rect x={-width/2} y="-11" width={width} height="21" rx="10" className={styles.numberPin} strokeWidth="1.2" />
      <text textAnchor="middle" y="5.9" fill="var(--lining-ink)" fontFamily="system-ui, sans-serif" fontWeight="800"
        fontSize={digits.length > 3 ? 15 : 19} textLength={digits.length > 3 ? width-5 : undefined}
        lengthAdjust="spacingAndGlyphs">{digits}</text>
    </g>}
  </svg>;
}
