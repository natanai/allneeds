import { useEffect, useId, useLayoutEffect, useState } from 'react';
import { useSiteTheme } from '../../ui/PageFrame';
import { INVENTORY_ADDED_EVENT } from '../../features/inventory/inventoryRepository';
import satchelSprite from '../../assets/satchel-frames.webp';
import styles from './StorageCase.module.css';

const leatherFrames = [
  { pin: [66.4, 29.6], lining: '' },
  { pin: [63.8, 25.1], lining: '' },
  { pin: [67.1, 15.5], lining: '12,20 21,16 39,19 59,24 57,32 16,34' },
  { pin: [61.2, 10.1], lining: '12,12 25,8 48,9 65,16 70,27 61,30 16,32' },
] as const;
const frameStepMs = 45;
export const satchelOpenPreviewMs = 170;

function LeatherSatchel({ id, frame }: { id: string; frame: number }) {
  const activeFrame = leatherFrames[frame] ?? leatherFrames[0];
  const art = <image href={satchelSprite} x={-frame * 84} y="0" width="336" height="72" />;
  return <>
    <defs>
      <clipPath id={id+'-frame'}><rect width="84" height="72" /></clipPath>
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
  </>;
}

/** The back and tabbed dividers fan up behind the fixed front pocket. */
function CardFile({ frame }: { frame: number }) {
  return <g fill="var(--case-color)" stroke="var(--outline)" strokeWidth="2.8">
    <g transform={`translate(0 ${-frame * 2})`}>
      <path d="M28 25v-5a11 11 0 0 1 11-11h6a11 11 0 0 1 11 11v5h-7v-5a4 4 0 0 0-4-4h-6a4 4 0 0 0-4 4v5Z" />
      <rect x="8" y="21" width="68" height="40" rx="9" />
    </g>
    <path d="M7 31h70l-5 27H12Z" fill="var(--case-shade)" />
    <g strokeWidth="2">
      <path transform={`translate(0 ${-frame * 2})`} fill="var(--action)" d="M12 43V25q0-5 5-5h10q3 0 5 5l2 4h33q5 0 5 5v9Z"/>
      <path transform={`translate(0 ${-frame * 1.5})`} fill="var(--attention)" d="M11 44V33q0-5 5-5h13l3-5q1-2 4-2h11q3 0 4 2l3 6h14q5 0 5 5v10Z"/>
      <path transform={`translate(0 ${-frame})`} fill="var(--positive)" d="M10 45V35q0-5 5-5h34l4-6q1-2 4-2h11q5 0 5 5v18Z"/>
      <rect x="10" y="33" width="64" height="22" rx="4" fill="var(--folder-paper)" />
    </g>
    <path d="M5 37q-1-7 6-7h11c7 0 6 6 13 6h14c7 0 6-6 13-6h11q7 0 6 7L75 59q-1 7-9 7H18q-8 0-9-7Z"/>
    <path d="M12 47l2 10q.5 4 5 4h46q4.5 0 5-4l2-10" fill="none" stroke="var(--case-shade)" strokeWidth="4"/>
    <path d="M9 38q0-4 4-4h8M63 34h8q4 0 4 4" fill="none" stroke="var(--case-lit)" strokeWidth="2.5"/>
  </g>;
}

/** Stepped edges, a lift-up lid and two catches around the inset label. */
function PartsTray({ frame }: { frame: number }) {
  const lift = frame * 3;
  return <g fill="var(--case-color)" strokeLinejoin="miter" strokeLinecap="butt">
    <path fill="var(--outline)" d="M6 24h72v4h3v36h-4v4H7v-4H3V28h3Z" />
    <path fill="var(--case-shade)" d="M6 28h72v35H6Z"/>
    <path fill="var(--folder-paper)" d="M12 37V27h20v3h17v-3h21v10Z"/>
    <path fill="var(--lining)" d="M15 31h52v4H15Z"/>
    <g transform={`translate(0 ${-lift})`}>
      <path fill="var(--outline)" d="M24 24V13h4v-3h28v3h4v11h-8v-8H32v8Z"/>
      <path fill="var(--case-shade)" d="M29 12h26v2H29Z"/>
      <path fill="var(--outline)" d="M6 21h72v3h3v12H3V24h3Z"/>
      <path d="M6 26h3v-3h66v3h3v7H6Z"/>
      <path fill="var(--lining)" d="M6 26h3v7H6Zm3-3h66v3H9Z"/>
      <path fill="var(--case-shade)" d="M75 26h3v7H9v-3h66Z"/>
    </g>
    <path d="M6 36h72v25h-3v3H9v-3H6Z"/>
    <path fill="var(--lining)" d="M6 36h72v3H9v22H6Z"/>
    <path fill="var(--case-shade)" d="M75 39h3v22h-3v3H9v-3h66Z"/>
    {[9, 65].map(x => <g key={x} transform={`translate(${x} ${30 + frame * 2})`}>
      <rect width="10" height="14" fill="var(--outline)"/>
      <path fill="var(--case-shade)" d="M2 2h6v9H2Z"/>
      <path fill="var(--lining)" d="M2 2h6v3H2Z"/>
    </g>)}
  </g>;
}

/** Only the illustration changes frame. The board always measures the same box. */
export function SatchelMark({ count, className = '', open = false, animateDeposits = false }: {
  count?: number; className?: string; open?: boolean; animateDeposits?: boolean;
}) {
  const storage = useSiteTheme().options.storage;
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
  const target = open || deposit === 'opening' || deposit === 'paper' ? leatherFrames.length - 1 : 0;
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
  const tray = storage === 'tray';
  const width = Math.min(42, Math.max(tray ? 32 : 22, digits.length * 11 + 9));
  const [pinX, pinY] = storage === 'leather' ? (leatherFrames[frame] ?? leatherFrames[0]).pin : [42, 50];
  const x = Math.min(pinX, 83 - width / 2);
  const y = Math.max(11, pinY);
  const radius = tray ? 0 : 10;
  return <svg viewBox="0 0 84 72" className={`${styles.satchelMark} ${className}`} data-satchel-mark={count !== undefined ? "" : undefined} data-satchel-icon={count === undefined ? "" : undefined}
    data-satchel-material={storage} data-satchel-frame={frame} data-satchel-deposit={animateDeposits ? deposit : undefined} aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
    <defs>
      <clipPath id={id+'-deposit'}><rect x="23" y="0" width="34" height={storage === 'leather' ? 33 : 35} /></clipPath>
    </defs>
    {storage === 'leather' ? <LeatherSatchel id={id} frame={frame} /> : tray ? <PartsTray frame={frame} /> : <CardFile frame={frame} />}
    {deposit === 'paper' && <g clipPath={`url(#${id}-deposit)`} data-satchel-deposit-paper="">
      <g className={styles.depositPaper}>
        <rect x="31" y="3" width="20" height="25" rx="1" fill="var(--folder-paper)" stroke="var(--folder-ink)" strokeWidth=".65" />
        <path d="M35 9h12m-12 5h10m-10 5h12" stroke="var(--folder-ink)" strokeWidth=".8" opacity=".75" />
      </g>
    </g>}
    {count !== undefined && <g transform={`translate(${x} ${y})`} data-satchel-pins={digits}>
      <rect x={-width/2} y="-9" width={width} height="21" rx={radius} fill="var(--case-shade)" />
      <rect x={-width/2} y="-11" width={width} height="21" rx={radius} className={styles.numberPin} strokeWidth="1.2" />
      <text textAnchor="middle" y="5.9" fill={tray ? 'var(--caption-ink)' : 'var(--lining-ink)'} fontFamily="system-ui, sans-serif" fontWeight="800"
        fontSize={digits.length > 3 ? 15 : 19} textLength={digits.length > 3 ? width-5 : undefined}
        lengthAdjust="spacingAndGlyphs">{digits}</text>
    </g>}
  </svg>;
}
