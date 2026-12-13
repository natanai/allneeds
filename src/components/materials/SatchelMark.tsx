import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useSiteTheme } from '../../ui/PageFrame';
import { INVENTORY_ADDED_EVENT, type InventoryStrategy } from '../../features/inventory/inventoryRepository';
import { inventoryFolders, visibleFolders } from '../../features/inventory/useInventory';
import { readInventoryDraft } from '../../persistence/workflowDrafts';
import { CaseSnaps, pocketFold } from './StorageCase';
import { facePhoto, liningPhoto, pocketPhoto } from './satchelPhoto';
import styles from './StorageCase.module.css';

const frameStepMs = 45;
const openFrame = 3;
export const satchelOpenPreviewMs = 170;
const leatherTurnMs = 420;
export const leatherSatchelOpenPreviewMs = leatherTurnMs + 24;
const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
const ease = (n: number) => n * n * (3 - 2 * n);

/** Use the same saved filter and stocked-first order as the compartment. Only
 * the first four tabs fit at magnet scale. Card edges mark stocked folders. */
function RisingFolders({ inventory, progress }: { inventory: readonly InventoryStrategy[]; progress: number }) {
  const [filter] = useState(() => readInventoryDraft()?.coverageFilter ?? 'all');
  const folders = useMemo(() => visibleFolders(inventoryFolders(inventory),
    filter === 'hidden' ? 'all' : filter).slice(0, 4), [inventory, filter]);
  return <g className={styles.miniFolders}>
    {folders.map(({ need, matching }, index) => (
      <g key={need.slug} data-satchel-folder={need.slug} transform={`translate(4 ${(index - folders.length) * 7.3})`}>
        <g className={styles.miniFolder} transform={`translate(0 ${34 * (1 - ease(clamp01((progress - .55 - index * .035) / .32)))})`}>
          <path d="M0 5V2.5H16L18 0H39L41 2.5V13H0Z" fill="var(--folder-back)" stroke="var(--folder-edge)" strokeWidth=".55"/>
          {matching.length > 0 && <rect x="1" y="1.9" width="39" height="7" fill="var(--positive)" />}
          <path d="M0 13V3L2 1H25L27 3H40L41 4V13Z" fill="var(--folder-paper)" stroke="var(--folder-edge)" strokeWidth=".55" />
          <path d={`M4 5.2h.4M8 5.2h${Math.min(20, need.title.length * 1.3)}`} stroke="var(--folder-ink)" strokeWidth="1.2" opacity=".55"/>
        </g>
      </g>
    ))}
  </g>;
}

/** The white card hangs diagonally from the reel, independent of the fold. */
function CountBadge({ digits, progress }: { digits: string; progress: number }) {
  const width = Math.min(39, 16 + (digits.length - 1) * 7);
  const center = (16 - width) * .4;
  const left = center - width / 2;
  return <g transform={`translate(46 -4.7) rotate(${digits.length < 3 ? 27 : 15})`} data-satchel-pins={digits}>
    <g className={styles.badge} opacity={1 - ease(clamp01((progress - .12) / .25))} visibility={progress >= .37 ? "hidden" : "visible"}>
      <path d="M0 0v5m-2-1h4" fill="none" stroke="var(--badge-edge)" strokeWidth="1.9"/>
      <rect x={left} y="3.5" width={width} height="20" rx="1.3" fill="var(--badge-paper)" stroke="var(--badge-edge)" strokeWidth="1"/>
      <path d={`M${left + 1.5} 6.5h${width - 3}m0 15h-${width - 3}`} stroke="var(--badge-edge)" opacity=".58" />
      <path d="M-2.5 5h5" stroke="var(--badge-ink)" strokeWidth=".85"/>
      <text x={center} y="19.1" textAnchor="middle" fill="var(--badge-ink)" fontFamily="system-ui,sans-serif" fontWeight="800"
        fontSize={digits.length > 2 ? 13 : 14.8} textLength={digits.length > 1 ? width - 4 : undefined}
        lengthAdjust="spacingAndGlyphs">{digits}</text>
    </g>
  </g>;
}

// Coordinates are relative to the hinge at the top left of the pocket. The
// shoulder pad rests to its left, with the loose strap doubling back under it.
const strap = 'M1 1C12 0 14-5 13-13C13-17 10-16 3-16S-12-14-14-18';
const sling = 'M-13-19C-9-25 1-27 8-25.3S17-22 26-24.4S35-26 37-17S41-6 49-.6';
const cover = 'M.3 0C14 1.5 30 .8 47-.9Q49-1.3 49 1C48 19 52 27 52 35Q52 39.5 47 39C30 37.5 19 40 5 41.7Q-.5 42 .1 36C1 19 .5 8 .3 0Z';
const pocket = 'M.6 .2C10 .5 17 3 24 6Q26 7 30 5.4C39 2 44 1 49.5-.2C47 16 50 27 51 36Q52 40 47 40.5C28 41.7 16 41 2 40.5Q-1 40-.4 36C0 25 2 12 .6 .2Z';

// A two-sided flexible flap. Each strip shares the same hinge and follows
// the tangent of the leather; the free edge leads the turn. The endpoints
// use the complete artwork so there are no seams in either resting pose.
function FlapSurface({ id, lining, progress, children }: {
  id: string; lining: boolean; progress: number; children: ReactNode;
}) {
  const endpoint = progress === 0 || progress === 1;
  const visible = lining ? progress > 0 : progress < 1;
  const n = 12;
  const length = lining ? 46 : 42;
  const sign = lining ? -1 : 1;
  let projected = 0;
  const strips = Array.from({ length: n }, (_, i) => {
    const fraction = (i + .5) / n;
    const angle = Math.PI * progress + Math.sin(Math.PI * progress) * (fraction - .5) * 1.15;
    const delta = (42 + progress * 4) / n * Math.cos(angle);
    const from = sign * length * i / n;
    const to = sign * length * (i + 1) / n;
    const scale = delta / (to - from);
    const offset = projected - scale * from;
    projected += delta;
    return { from, to, scale, offset, visible: lining ? delta < -.025 : delta > .025 };
  });
  const surface = id + (lining ? '-inner' : '-outer');
  return <g data-satchel-cover={lining ? undefined : ''} data-satchel-lining={lining ? '' : undefined}
    visibility={visible ? 'visible' : 'hidden'}>
    {endpoint ? (visible ? children : null) : <>
      <defs>
        <g id={surface}>{children}</g>
        {strips.map(({ from, to }, i) => <clipPath key={i} id={surface + '-strip-' + i}>
          <rect x="-3" width="58" y={Math.min(from, to) - .18} height={Math.abs(to - from) + .36}/>
        </clipPath>)}
      </defs>
      {strips.map(({ scale, offset, visible: stripVisible }, i) => stripVisible &&
        <g key={i} transform={`matrix(1 0 0 ${scale} 0 ${offset})`} clipPath={`url(#${surface}-strip-${i})`}>
          <use href={`#${surface}`}/>
        </g>)}
    </>}
  </g>;
}

function LeatherSatchel({ id, progress, digits, inventory, children }: {
  id: string; progress: number; digits: string; inventory?: readonly InventoryStrategy[]; children: ReactNode;
}) {
  const leather = `url(#${id}-hide)`;
  return <g className={styles.leatherBag} data-satchel-body="" transform="matrix(.94 -.12 .085 .78 19 41)">
    {/* One fixed oblique projection for the strap, body and both flap faces.
        The raised lining fits in the existing magnet without a camera move. */}
    <defs>
      <clipPath id={id+'-face-photo'}><path d={cover}/></clipPath>
      <clipPath id={id+'-pocket-photo'}><path d={pocket}/></clipPath>
      <clipPath id={id+'-lining-photo'}><path d="M1.5-38L47.5-39L48.5 4H1.4Z"/></clipPath>
      {(['case-color', 'lining'] as const).map(color => <filter key={color} id={id+'-photo-'+color}
        x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
        <feFlood floodColor={`var(--${color})`} result="pigment"/>
        <feBlend in="pigment" in2="SourceGraphic" mode="color" result="tinted"/>
        <feComposite in="tinted" in2="SourceGraphic" operator="in"/>
      </filter>)}
      <linearGradient id={id+'-hide'} x1="0" y1=".3" x2="1" y2=".1">
        <stop stopColor="var(--case-lit)"/><stop offset=".05" stopColor="var(--case-color)"/>
        <stop offset=".22" stopColor="var(--case-shade)"/><stop offset=".5" stopColor="var(--case-color)"/>
        <stop offset=".78" stopColor="var(--case-lit)"/><stop offset=".94" stopColor="var(--case-color)"/>
        <stop offset="1" stopColor="var(--case-lit)"/>
      </linearGradient>
      <linearGradient id={id+'-fold'} x2="0" y2="1">
        <stop stopColor="white" stopOpacity=".22"/><stop offset=".12" stopColor="white" stopOpacity="0"/>
        <stop offset=".76" stopOpacity="0"/><stop offset=".94" stopOpacity=".32"/><stop offset="1" stopOpacity=".08"/>
      </linearGradient>
      <linearGradient id={id+'-cloth'} x2=".3" y2="1">
        <stop stopColor="var(--folder-paper)"/><stop offset=".65" stopColor="var(--lining)"/>
        <stop offset="1" stopColor="var(--zip-metal)"/>
      </linearGradient>
    </defs>
    <g fill="none" stroke="var(--case-edge)">
      <path d={strap} strokeWidth="2.1"/><path d={strap} stroke="var(--case-lit)" strokeWidth="1.45"/>
      <path d={sling} strokeWidth="3.3"/><path d={sling} stroke={leather} strokeWidth="2.4"/>
      <path d={sling} stroke="var(--case-thread)" strokeDasharray=".5 .9" strokeWidth=".32" transform="translate(0 -.9)"/>
      <path d="M-6-25Q0-27 6-25L7-22Q1-23-5-20Z" fill={leather} strokeWidth=".7"/>
      <path d="M-12-20l-3 2M-1 0l1 3M48-1l5 2-4 1" stroke="var(--zip-metal)" strokeWidth="1.4"/>
      <path d="M-12-20.3l-3 2M49-1l4 2" stroke="var(--snap)" strokeWidth=".48"/>
    </g>
    <circle cx="46" cy="-4.7" r="2.45" fill="var(--badge-ink)" stroke="var(--badge-edge)" strokeWidth=".85"/>
    <FlapSurface id={id} lining progress={progress}>
      <path d="M0 3V-40Q0-45 4-45L44-46Q49-46 49-41L50 4Z" fill={leather} stroke="var(--case-edge)"/>
      <path d="M1.5-38L47.5-39L48.5 4H1.4Z" fill={`url(#${id}-cloth)`}/>
      <image href={liningPhoto} x="1" y="-39" width="48" height="44" preserveAspectRatio="none" clipPath={`url(#${id}-lining-photo)`} filter={`url(#${id}-photo-lining)`} className={styles.photo}/>
      <path d="M1-2V-40Q1-44 4-44L44-45Q48-45 48-41L49-1" className={styles.stitching}/>
      <CaseSnaps y={-42.5} />
    </FlapSurface>
    {/* The near-side gusset and bottom seam give the angled bag real depth.
        They stay behind the pocket and the turning cover in every pose. */}
    <path d="M.6 .2Q-3.8 .1-4 4L-4.7 34Q-5.3 40.8-.6 43.1Q18 45 45.5 42.9L49.6 39.9L1 37Z"
      fill="var(--case-shade)" stroke="var(--case-edge)" strokeWidth=".65"/>
    <path d="M-2.7 3Q-3 18-3.4 34Q-3.8 39.7 .4 41.5L7 42.2" fill="none"
      stroke="var(--case-lit)" strokeWidth=".65" opacity=".8"/>
    <path d="M-1.9 5L-2.5 34Q-2.8 39.3 1.2 40.9" className={styles.stitching}/>
    <path d="M0 0Q25 4 50 0L51 37Q53 42 46 42H4Q-2 42-1 37Z" fill="var(--zip-tape)"/>
    {progress > 0 && inventory && <RisingFolders inventory={inventory} progress={progress} />}
    {children}
    <g data-satchel-pocket="">
      <path d="M16 7V2L32 1.5L34 9" fill="var(--badge-paper)" stroke="var(--folder-edge)" strokeWidth=".5"/>
      <path d={pocket} fill={leather} stroke="var(--case-edge)" />
      <image href={pocketPhoto} x="-1" y="0" width="53" height="42" preserveAspectRatio="none" clipPath={`url(#${id}-pocket-photo)`} filter={`url(#${id}-photo-case-color)`} className={styles.photo}/>
      <path d={pocket} fill={`url(#${id}-fold)`}/>
      <path d="M2 1Q2 14 1 36Q1 39 4 39H46Q50 39 49.5 36Q46 19 48 1" className={styles.stitching}/>
      <g transform="translate(5 -5) scale(40 15)">
        <path d={pocketFold} stroke="var(--zip-tape)" strokeWidth=".077" fill="none"/>
        <path d={pocketFold} stroke="var(--zip-metal)" strokeWidth=".038" strokeDasharray=".009 .02" fill="none"/>
      </g>
      <path d="M6 5.6L2 7.1" stroke="var(--zip-metal)" strokeWidth="1.3"/>
      <CaseSnaps y={34.5} />
    </g>
    <FlapSurface id={id} lining={false} progress={progress}>
      <path d={cover} fill={leather} stroke="var(--case-edge)" />
      <image href={facePhoto} x="-1" y="-1" width="53" height="43" preserveAspectRatio="none" clipPath={`url(#${id}-face-photo)`} filter={`url(#${id}-photo-case-color)`} className={styles.photo}/>
      <path d={cover} fill={`url(#${id}-fold)`}/>
      <path d="M24 38Q26 35 25 27L26 20C26 35 25 35 39 38Q26 36 24 38Z" fill="var(--case-edge)" opacity=".18"/>
      <path d="M26 23C28 31 25 33 39 37Q25 35 26 34Z" fill="var(--case-lit)" opacity=".27"/>
      <path d="M1.2 .8Q2 20 1 36Q.7 41 5 40.6C24 38.2 31 36.8 47 38Q51 38.6 51 35Q47 14 48 0" className={styles.stitching}/>
    </FlapSurface>
    <CountBadge digits={digits} progress={progress} />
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
        update(time === 1 ? target : start + (target - start) * ease(time));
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
  const paper = deposit === 'paper' && <g transform={leather ? 'translate(-16 -45)' : undefined} data-satchel-deposit-paper="">
    <clipPath id={id+'-deposit'}><rect x="23" width="34" height={leather ? 52 : 35} /></clipPath>
    <g clipPath={`url(#${id}-deposit)`}>
      <g className={styles.depositPaper}>
        <rect x="31" y="3" width="20" height="25" rx="1" fill="var(--folder-paper)" stroke="var(--folder-ink)" strokeWidth=".65" />
        <path d="M35 9h12m-12 5h10m-10 5h12" stroke="var(--folder-ink)" strokeWidth=".8" opacity=".75" />
      </g>
    </g>
  </g>;
  return <svg viewBox="0 0 84 72" className={styles.satchelMark} data-satchel-mark=""
    data-satchel-material={storage} data-satchel-frame={frame} data-satchel-pose={leather ? Math.round(progress * 36) : undefined} data-satchel-deposit={animateDeposits ? deposit : undefined} aria-hidden="true" focusable="false" strokeLinejoin="round" strokeLinecap="round">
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
