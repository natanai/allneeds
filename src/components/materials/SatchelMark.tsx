import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSiteTheme } from '../../ui/PageFrame';
import { INVENTORY_ADDED_EVENT, type InventoryStrategy } from '../../features/inventory/inventoryRepository';
import { inventoryFolders, visibleFolders } from '../../features/inventory/useInventory';
import { readInventoryDraft } from '../../persistence/workflowDrafts';
import satchelAtlas from '../../assets/satchel-registered-atlas.webp';
import styles from './StorageCase.module.css';

const frameStepMs = 45;
const openFrame = 3;
export const satchelOpenPreviewMs = 170;
const leatherTurnMs = 420;
const leatherPoseCount = 16;
export const leatherSatchelOpenPreviewMs = leatherTurnMs + 24;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));

// Each cell is a complete, independently illustrated, registered pose.
// The four stacked atlas sections are the artwork, leather, cloth and paper.
// The fixed viewport and common origin never move or scale during the turn.
const cellWidth = 168;
const cellHeight = 144;
const atlasWidth = cellWidth * 4;
const atlasHeight = cellHeight * 16;
const badgePositions = [
  [61.8, 41.7, 12], [61.8, 41.2, 12], [61.8, 40.4, -3],
  [65.7, 39.3, -8], [64.3, 37.0, -12], [63.2, 34.7, -10],
] as const;
// Hand-registered card outlines in the original 168 × 144 artwork cells.
 // The first edge is the hanging edge; scale around its midpoint.
const badgeOutlines = [
  [[118,70],[133,74],[130,97],[115,93]],
  [[117,70],[132,74],[129,97],[114,93]],
  [[117,69],[134,73],[133,94],[117,90]],
  [[123,68],[138,72],[142,89],[126,87]],
  [[120,66],[135,70],[139,85],[123,82]],
  [[117,62],[133,64],[138,80],[121,77]],
] as const;
const lastFolderPose = [8, 10, 12, 14, 15] as const;

function LeatherSatchel({ id, progress, digits, inventory, children }: {
  id: string; progress: number; digits: string; inventory?: readonly InventoryStrategy[]; children: ReactNode;
}) {
  const { options } = useSiteTheme();
  const opening = progress > 0;
  const filter = useMemo(() => opening ? readInventoryDraft()?.coverageFilter ?? 'all' : 'all', [opening]);
  const folders = useMemo(() => inventory ? visibleFolders(inventoryFolders(inventory),
    filter === 'hidden' ? 'all' : filter).slice(0, 4) : [], [inventory, filter]);
  const pose = Math.round(progress * (leatherPoseCount - 1));
  // The last eight drawings share the same open body and show the folder
  // stack rising. A restrictive coverage filter limits the illustrated rise.
  const lastPose = inventory ? lastFolderPose[folders.length]! : 15;
  const artPose = pose <= 8 ? pose : 8 + Math.round((pose - 8) * (lastPose - 8) / 7);
  const x = -(artPose % 4) * cellWidth;
  const y = -Math.floor(artPose / 4) * cellHeight;
  const badge = badgePositions[artPose];
  const [badgeX, badgeY, badgeAngle] = badge ?? badgePositions[0];
  const badgeScale = digits.length <= 1 ? 1 : digits.length === 2 ? 1.2 : 1.25;
  const outline = badgeOutlines[artPose];
  const hangingX = outline ? (outline[0][0] + outline[1][0]) / 4 : badgeX;
  const hangingY = outline ? (outline[0][1] + outline[1][1]) / 4 : badgeY;
  const badgeFontSize = digits.length === 1 ? 6.4 : digits.length === 2 ? 6.6 :
    Math.max(3.6, 5.8 - (digits.length - 3) * .8);
  const badgeClip = id + '-count-card';
  const grain = clamp01(options.casegrain / 100);
  const flatten = Math.max(0, (65 - options.casegrain) / 65);
  const contrast = 1 + Math.max(0, grain - .65);
  const materials = [
    { color: '--case-color', custom: options.casecolor.toUpperCase() !== '#71372D', texture: true },
    { color: '--lining', custom: options.caselining.toUpperCase() !== '#D7BC8F', texture: true },
    { color: '--folder-paper', custom: options.casefolder !== 'auto', texture: false },
  ] as const;
  const draw = (layer: number, effect?: string) => <image href={satchelAtlas}
    x={x} y={y - layer * cellHeight * 4} width={atlasWidth} height={atlasHeight}
    preserveAspectRatio="none" filter={effect ? `url(#${effect})` : undefined}/>;

  return <g className={styles.leatherBag} data-satchel-body="" data-satchel-art-frame={artPose}>
    <defs>
      {materials.map(({ color, custom, texture }, i) => {
        if (!custom && (!texture || options.casegrain === 65)) return null;
        const tint = id + '-satchel-material-' + i;
        return <filter key={color} id={tint} x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
          {custom && <>
            <feFlood floodColor={`var(${color})`} result="pigment"/>
            <feBlend in="pigment" in2="SourceGraphic" mode="color" result="colored"/>
            <feComposite in="colored" in2="SourceGraphic" operator="in" result="tinted"/>
          </>}
          {texture && <>
            <feComponentTransfer in={custom ? 'tinted' : 'SourceGraphic'} result="detailed">
              <feFuncR type="linear" slope={contrast} intercept={(1 - contrast) / 2}/>
              <feFuncG type="linear" slope={contrast} intercept={(1 - contrast) / 2}/>
              <feFuncB type="linear" slope={contrast} intercept={(1 - contrast) / 2}/>
            </feComponentTransfer>
            <feFlood floodColor={`var(${color})`} floodOpacity={flatten} result="flatColor"/>
            <feComposite in="flatColor" in2="SourceGraphic" operator="in" result="flat"/>
            <feBlend in="flat" in2="detailed" mode="normal"/>
          </>}
        </filter>;
      })}
    </defs>
    <svg data-satchel-viewport="" data-satchel-cover={pose < 6 ? '' : undefined}
      data-satchel-lining={pose >= 6 ? '' : undefined} x="0" y="0" width="84" height="72"
      viewBox="0 0 168 144" overflow="hidden">
      {draw(0)}
      {materials.map(({ color, custom, texture }, i) =>
        (custom || (texture && options.casegrain !== 65)) &&
        <g key={color}>{draw(i + 1, id + '-satchel-material-' + i)}</g>)}
    </svg>
    {/* The illustrated tabs stay in the approved artwork. Small live print
        marks identify the same filtered folders in the same order. */}
    {pose === 15 && folders.map(({ need }, i) => (
      <g key={need.slug} data-satchel-folder={need.slug} transform={`translate(43 ${43 - (folders.length - i) * 3.2})`}>
        <title>{need.title}</title>
        <path d={`M0 0h${Math.min(6, 1.1 + need.title.length * .28)}`}
          stroke="var(--folder-ink)" strokeWidth=".45" opacity=".45"/>
      </g>
    ))}
    {children}
    {/* Enlarge the original painted card and its live print together.
        The full satchel and its measured box never scale. */}
    <g data-satchel-pins={digits} data-satchel-badge-scale={badgeScale}
      visibility={badge ? 'visible' : 'hidden'}
      transform={`translate(${hangingX} ${hangingY}) scale(${badgeScale}) translate(${-hangingX} ${-hangingY})`}>
      {outline && badgeScale > 1 && <>
        <defs><clipPath id={badgeClip} clipPathUnits="userSpaceOnUse">
          <polygon points={outline.map(([px, py]) => `${px / 2},${py / 2}`).join(' ')}/>
        </clipPath></defs>
        <g data-satchel-enlarged-card="" clipPath={`url(#${badgeClip})`}>
          <image href={satchelAtlas} x={x / 2} y={y / 2} width={atlasWidth / 2}
            height={atlasHeight / 2} preserveAspectRatio="none"/>
        </g>
      </>}
      <g transform={`translate(${badgeX} ${badgeY}) rotate(${badgeAngle})`}>
        <text textAnchor="middle" dominantBaseline="central" fill="var(--badge-ink)"
          fontFamily="Arial Narrow, Arial, sans-serif" fontWeight="700" fontSize={badgeFontSize}
          textLength={digits.length > 1 ? 6 : undefined} lengthAdjust="spacingAndGlyphs"
          style={{ fontVariantNumeric: 'tabular-nums', letterSpacing: '0' }}>{digits}</text>
      </g>
    </g>
  </g>;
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
export function SatchelMark({ inventory, count = inventory?.length, open = false, animateDeposits = false }: {
  open?: boolean; animateDeposits?: boolean;
} & ({ inventory: readonly InventoryStrategy[]; count?: never } | { count: number; inventory?: never })) {
  const storage = useSiteTheme().options.storage;
  const leather = storage === 'leather';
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
      const lift = leather ? leatherTurnMs + 24 : 185;
      timers = [window.setTimeout(() => setDeposit('paper'), lift),
        window.setTimeout(() => setDeposit('closing'), lift + 315),
        window.setTimeout(() => setDeposit('idle'), lift * 2 + 315)];
    };
    window.addEventListener(INVENTORY_ADDED_EVENT, add);
    motion.addEventListener('change', cancel);
    return () => { clear(); window.removeEventListener(INVENTORY_ADDED_EVENT, add); motion.removeEventListener('change', cancel); };
  }, [animateDeposits, open, leather]);
  const target = open || deposit === 'opening' || deposit === 'paper' ? openFrame : 0;
  const [position, setPosition] = useState(target);
  const positionRef = useRef(target);
  useLayoutEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const start = positionRef.current;
    let request = 0;
    let timeout = 0;
    const update = (next: number) => { positionRef.current = next; setPosition(next); };
    const cancel = () => { window.cancelAnimationFrame(request); window.clearTimeout(timeout); };
    const settle = () => { cancel(); update(target); };
    const preferenceChanged = () => { if (reduced.matches) settle(); };
    if (start === target || reduced.matches) { settle(); return; }
    if (leather) {
      const began = performance.now();
      const duration = leatherTurnMs * Math.abs(target - start) / openFrame;
      const tick = (now: number) => {
        const time = clamp01((now - began) / duration);
        update(time === 1 ? target : start + (target - start) * time);
        if (time < 1) request = window.requestAnimationFrame(tick);
      };
      request = window.requestAnimationFrame(tick);
    } else {
      const step = () => {
        const next = positionRef.current + Math.sign(target - positionRef.current);
        const reached = Math.abs(target - positionRef.current) <= 1;
        update(reached ? target : next);
        if (!reached) timeout = window.setTimeout(step, frameStepMs);
      };
      timeout = window.setTimeout(step, frameStepMs);
    }
    reduced.addEventListener('change', preferenceChanged);
    return () => { cancel(); reduced.removeEventListener('change', preferenceChanged); };
  }, [target, leather]);
  const progress = clamp01(position / openFrame);
  const frame = progress === 0 ? 0 : progress === 1 ? openFrame : progress < .5 ? 1 : 2;

  const digits = String(count ?? 0);
  const tray = storage === 'tray';
  const width = Math.min(42, Math.max(tray ? 32 : 22, digits.length * 11 + 9));
  const radius = tray ? 0 : 10;
  const paper = deposit === 'paper' && <g transform={leather ? 'translate(0 6)' : undefined} data-satchel-deposit-paper="">
    <clipPath id={id+'-deposit'}><rect x="23" width="34" height={leather ? 42 : 35} /></clipPath>
    <g clipPath={`url(#${id}-deposit)`}>
      <g className={styles.depositPaper}>
        <rect x="31" y="3" width="20" height="25" rx="1" fill="var(--folder-paper)" stroke="var(--folder-ink)" strokeWidth=".65" />
        <path d="M35 9h12m-12 5h10m-10 5h12" stroke="var(--folder-ink)" strokeWidth=".8" opacity=".75" />
      </g>
    </g>
  </g>;
  return <svg viewBox="0 0 84 72" className={styles.satchelMark} data-satchel-mark=""
    data-satchel-material={storage} data-satchel-frame={frame} data-satchel-pose={leather ? Math.round(progress * (leatherPoseCount - 1)) : undefined} data-satchel-deposit={animateDeposits ? deposit : undefined} aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
    {leather ? <LeatherSatchel id={id} progress={progress} digits={digits} inventory={inventory}>{paper}</LeatherSatchel>
      : tray ? <PartsTray frame={frame} /> : <CardFile frame={frame} />}
    {!leather && paper}
    {!leather && <g transform="translate(42 50)" data-satchel-pins={digits}>
      <rect x={-width/2} y="-9" width={width} height="21" rx={radius} fill="var(--case-shade)" />
      <rect x={-width/2} y="-11" width={width} height="21" rx={radius} className={styles.numberPin} strokeWidth="1.2" />
      <text textAnchor="middle" y="5.9" fill={tray ? 'var(--caption-ink)' : 'var(--lining-ink)'} fontFamily="system-ui, sans-serif" fontWeight="800"
        fontSize={digits.length > 3 ? 15 : 19} textLength={digits.length > 3 ? width-5 : undefined}
        lengthAdjust="spacingAndGlyphs">{digits}</text>
    </g>}
  </svg>;
}
