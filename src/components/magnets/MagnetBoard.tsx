import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import type {
  AriaAttributes,
  CSSProperties,
  DOMAttributes,
  DragEvent as ReactDragEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';
import { Link } from 'react-router';

import {
  clearMagnetObstacle,
  getAabbCollision,
  getMagnetTilt,
  hasOverlappingPlacements,
  limitVector,
  mergeVisibleMagnetOrder,
  magnetPacking,
  orderMagnetsByVisualRows,
  packMagnets,
  packHomeMagnets,
  scalePointerDelta,
  slideSolidMagnet,
  homeLiftedPressureApplies,
} from './magnetMath';
import {
  magnetViewportForWidth,
  readMagnetViewportLayout,
  writeMagnetViewportLayout,
} from '../../persistence/magnetLayoutStore';
import { assetPath } from '../../data/catalog';
import styles from './MagnetBoard.module.css';
import needArt from './NeedMagnetArt.module.css';
import { PhysicsToggle } from './PhysicsToggle';
import { SelectionMark } from '../../ui/primitives';

export type MagnetTone = 'action' | 'positive' | 'attention' | 'selection' | 'quiet' | 'primary';
export type MagnetKind = 'default' | 'feeling' | 'need' | 'nav';

export type MagnetBoardItem = {
  id: string;
  label: string;
  detail?: string;
  badge?: string;
  to?: string;
  state?: unknown;
  /** Pending activity is distinct from current route and answer selection. */
  pending?: boolean;
  onActivate?: () => void;
  tone?: MagnetTone;
  kind?: MagnetKind;
  icon?: ReactNode;
  /** A separately shaped magnet with the same board positioning and drag behavior. */
  graphic?: ReactNode;
  /** Optional native-link activation after drag/click suppression. */
  onGraphicLinkActivate?: (event: ReactMouseEvent<HTMLAnchorElement>) => void;
  iconUrl?: string;
  needSlug?: string;
  active?: boolean;
  selected?: boolean;
  ariaLabel?: string;
  ariaPressed?: AriaAttributes['aria-pressed'];
  ariaExpanded?: boolean;
  ariaHasPopup?: AriaAttributes['aria-haspopup'];
  ariaControls?: string;
  /** Separate native controls on a compound content magnet. */
  actions?: ReactNode;
  controls?: ReactNode;
  /** A small, unframed value beside a compound magnet's label. */
  annotation?: string;
  /** Independent material face on the transient home physics surface. */
  home?: {
    column: number;
    part: 'device' | 'caption';
    content: ReactNode;
    pressed?: boolean;
    onPointerDown?: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerUp?: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerCancel?: (event: ReactPointerEvent<HTMLElement>) => void;
    onPointerLeave?: (event: ReactPointerEvent<HTMLElement>) => void;
    onDrag?: () => void;
    onClick?: (event: ReactMouseEvent<HTMLElement>) => void;
  };
};

type Point = { x: number; y: number };
type MagnetElement = HTMLAnchorElement | HTMLButtonElement | HTMLDivElement;

type KineticMagnet = {
  id: string;
  element: MagnetElement;
  x: number;
  y: number;
  width: number;
  height: number;
  vx: number;
  vy: number;
  mass: number;
  wobble: number;
  wobbleVelocity: number;
  dragging: boolean;
  solid: boolean;
};

type DragState = {
  id: string;
  pointerId: number;
  element: MagnetElement;
  captureTarget: MagnetElement;
  pickedUp: boolean;
  startPointer: Point;
  origin: Point;
  pointerScale: Point;
  lastPointer: Point;
  lastTime: number;
  releaseVx: number;
  releaseVy: number;
  moved: boolean;
};

type PointerField = {
  active: boolean;
  pressed: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lastTime: number;
};

type SurfaceGesture = {
  pointerId: number;
  pointerType: string;
  startPointer: Point;
  lastPointer: Point;
  active: boolean;
  holdTimer: number | null;
};

type DropWave = {
  sourceId: string;
  x: number;
  y: number;
  startedAt: number;
  strength: number;
  reached: Set<string>;
};

type MagnetBoardProps = {
  items: MagnetBoardItem[];
  playMode: boolean;
  onPlayModeChange: (checked: boolean) => void;
  ariaLabel?: string;
  storageKey: string;
  variant?: 'content' | 'nav' | 'home';
  shuffleVersion?: number;
  className?: string;
  /** An embedded board shares its surrounding panel's edge rather than drawing a second frame. */
  mount?: 'standalone' | 'embedded';
  /** Stationary printing below the transient home magnets. */
  homePrinting?: { top: ReactNode; bottom: ReactNode };
};

const DRAG_THRESHOLD = 6;
const CLICK_SUPPRESSION_MS = 320;
const MAX_POINTER_SPEED = 960;
const RELEASE_VELOCITY_SCALE = 0.85;
const MAX_RELEASE_SPEED = 780;
const RELEASE_DEAD_ZONE = 7;
const LINEAR_DRAG = 3.2;
const EDGE_RESTITUTION = 0.16;
const COLLISION_RESTITUTION = 0.07;
const SURFACE_RADIUS = 170;
const SURFACE_COUPLING = 0.14;
const LIFTED_PRESSURE_REACH = 1.9;
const LIFTED_PRESSURE_ACCELERATION = 1450;
const LIFTED_PRESSURE_APPROACH_GAIN = 0.7;
const LIFTED_SURFACE_COUPLING = 0.34;
const REST_CONTACT_CORRECTION = 0.2;
const DROP_WAVE_SPEED = 235;
const DROP_WAVE_IMPULSE = 9;
const WOBBLE_SPRING = 34;
const WOBBLE_DAMPING = 6.8;
const PUSHER_SIZE = 44;
const PUSHER_CONTACT_CORRECTION = 0.76;
const PUSHER_VELOCITY_TRANSFER = 0.82;
const PUSHER_MAX_IMPULSE_SPEED = 520;
const TOUCH_PUSH_HOLD_MS = 240;
const TOUCH_PUSH_CANCEL_DISTANCE = 8;
// Heavier objects slide and settle with less recoil on the same solver.
const HOME_MOTION = { drag: 5.2, pressure: 0.62, release: 0.58, edgeRestitution: 0.04, deviceDrag: 18, deviceRelease: 0.22, deviceRestSpeed: 12 } as const;

function clamp(value: number, min: number, max: number) {
  if (min > max) return min;
  return Math.min(max, Math.max(min, value));
}

function applyPosition(magnet: KineticMagnet) {
  magnet.element.style.setProperty('--magnet-x', `${magnet.x.toFixed(2)}px`);
  magnet.element.style.setProperty('--magnet-y', `${magnet.y.toFixed(2)}px`);
  magnet.element.style.setProperty('--magnet-wobble-y', `${clamp(magnet.wobble, -3, 3).toFixed(2)}px`);
  magnet.element.style.setProperty('--magnet-rock', `${clamp(magnet.vx * 0.0035 + magnet.wobble * 0.2, -2.6, 2.6).toFixed(2)}deg`);
}

/** Same board solver, two contact modes: a lifted word may cross a face;
 * solid device housings keep hard contact even while being dragged. */
function moveSolidDevice(
  magnet: KineticMagnet, magnets: readonly KineticMagnet[], target: Point,
  board: HTMLDivElement, isFixed: (id: string) => boolean,
) {
  return slideSolidMagnet(magnet, magnets.filter(other => other.solid), target,
    { width: board.clientWidth, height: board.clientHeight },
    other => other.dragging || isFixed(other.id));
}

function kickWobble(magnet: KineticMagnet, impulse: number) {
  magnet.wobbleVelocity = clamp(
    magnet.wobbleVelocity + impulse / Math.max(magnet.mass, 0.5),
    -95,
    95,
  );
}

function shuffled<T>(values: T[]) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const other = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[other]] = [copy[other]!, copy[index]!];
  }
  return copy;
}

function boardPointFromClient(
  board: HTMLDivElement,
  clientX: number,
  clientY: number,
): Point {
  const rect = board.getBoundingClientRect();
  const point = scalePointerDelta(
    clientX - rect.left,
    clientY - rect.top,
    board.offsetWidth,
    board.offsetHeight,
    rect.width,
    rect.height,
  );
  return {
    x: point.x - board.clientLeft,
    y: point.y - board.clientTop,
  };
}

export function MagnetBoard({
  items,
  playMode,
  onPlayModeChange,
  ariaLabel = 'Magnet board',
  storageKey,
  variant = 'content',
  shuffleVersion = 0,
  className = '',
  mount = 'standalone',
  homePrinting,
}: MagnetBoardProps) {
  const boardRef = useRef<HTMLDivElement>(null);
  const elementsRef = useRef(new Map<string, MagnetElement>());
  const magnetsRef = useRef(new Map<string, KineticMagnet>());
  const dragRef = useRef<DragState | null>(null);
  const controlPointerRef = useRef<{ id: string; pointer: number } | null>(null);
  const controlFocusRef = useRef<string | null>(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  // Slider values and choice feedback are not geometry. Keep the live native
  // controls mounted and measured while their values change under a pointer.
  const layoutItems = variant === 'home'
    ? JSON.stringify(items.map(item => [item.id, item.home?.column, item.home?.part]))
    : items.some((item) => item.controls || item.actions)
    ? JSON.stringify(items.map((item) => [item.id, item.label, item.detail, item.badge, item.kind, item.needSlug, item.iconUrl, Boolean(item.actions), Boolean(item.controls)]))
    : items;
  const controlIsActive = useCallback((id: string) => {
    const drag = dragRef.current;
    return controlPointerRef.current?.id === id || controlFocusRef.current === id || (drag?.id === id && !drag.pickedUp);
  }, []);
  const surfaceGestureRef = useRef<SurfaceGesture | null>(null);
  const suppressClickUntilRef = useRef(new Map<string, number>());
  const pointerFieldRef = useRef<PointerField>({
    active: false,
    pressed: false,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    lastTime: 0,
  });
  const tiltFieldRef = useRef({ x: 0, y: 0, baselineGamma: null as number | null, baselineBeta: null as number | null });
  const dropWavesRef = useRef<DropWave[]>([]);
  const motionDirtyRef = useRef(false);
  const settledSinceRef = useRef(0);
  const readyRef = useRef(false);
  const lastLayoutWidthRef = useRef(0);
  const lastLayoutHeightRef = useRef(0);
  const lastStorageKeyRef = useRef(storageKey);
  const navOrderRef = useRef<string[]>([]);
  const navOrderViewportRef = useRef<ReturnType<typeof magnetViewportForWidth> | null>(null);
  const previousShuffleVersionRef = useRef(shuffleVersion);
  const [layoutReady, setLayoutReady] = useState(false);

  const persist = useCallback((layoutWidth?: number, layoutHeight?: number) => {
    const board = boardRef.current;
    if (variant === 'home' || !board || !readyRef.current) return;
    // Coordinates belong to the last completed measurement, including during
    // the frame between a viewport resize and its scheduled board layout.
    const width = Math.max(layoutWidth ?? lastLayoutWidthRef.current, 1);
    const height = Math.max(layoutHeight ?? lastLayoutHeightRef.current, 1);
    const magnets: Record<string, { x: number; y: number; xPct: number; yPct: number }> = {};

    magnetsRef.current.forEach((magnet) => {
      magnets[magnet.id] = {
        x: Number(magnet.x.toFixed(2)),
        y: Number(magnet.y.toFixed(2)),
        xPct: Number((magnet.x / width).toFixed(4)),
        yPct: Number((magnet.y / height).toFixed(4)),
      };
    });

    let order: string[] | undefined;
    if (variant === 'nav') {
      const visibleOrder = orderMagnetsByVisualRows(
        [...magnetsRef.current.values()],
      ).map((magnet) => magnet.id);
      navOrderRef.current = mergeVisibleMagnetOrder(navOrderRef.current, visibleOrder);
      order = navOrderRef.current;
    }

    try {
      const storedPositions = variant === 'nav' ? readMagnetViewportLayout(storageKey, width)?.magnets : undefined;
      writeMagnetViewportLayout(storageKey, {
        magnets: storedPositions ? { ...storedPositions, ...magnets } : magnets,
        boardWidth: Number(width.toFixed(2)),
        boardHeight: Number(height.toFixed(2)),
        ...(order ? { order } : {}),
      }, playMode);
    } catch {
      // Persistence is optional in restricted/private browser contexts.
    }
  }, [playMode, storageKey, variant]);

  const layout = useCallback((
    shouldShuffle = false,
    preferStored = true,
    forceNavRestPack = false,
  ) => {
    const board = boardRef.current;
    if (!board) return;

    const boardWidth = board.clientWidth;
    if (boardWidth < 80) {
      readyRef.current = false;
      setLayoutReady(false);
      return;
    }

    const elements = itemsRef.current
      .map((item) => ({ item, element: elementsRef.current.get(item.id) }))
      .filter((entry): entry is { item: MagnetBoardItem; element: MagnetElement } => Boolean(entry.element));
    const displayElements = elements;
    if (!displayElements.length || displayElements.some(({ element }) => element.offsetWidth <= 0 || element.offsetHeight <= 0)) {
      readyRef.current = false;
      setLayoutReady(false);
      return;
    }

    const packNavAtRest = variant === 'nav' && (forceNavRestPack || !playMode);
    const stored = preferStored && variant !== 'home'
      ? readMagnetViewportLayout(storageKey, boardWidth)
      : null;
    const viewportClass = magnetViewportForWidth(boardWidth);
    if (variant === 'nav' && navOrderViewportRef.current !== viewportClass) {
      navOrderViewportRef.current = viewportClass;
      navOrderRef.current = stored?.order ?? [];
    }
    const canReuseCurrent = variant !== 'home' && preferStored
      && !shouldShuffle
      && !packNavAtRest
      && lastStorageKeyRef.current === storageKey
      && Math.abs(lastLayoutWidthRef.current - boardWidth) < 0.5;
    if (!canReuseCurrent) {
      dropWavesRef.current = [];
      pointerFieldRef.current.active = false;
      pointerFieldRef.current.pressed = false;
      pointerFieldRef.current.vx = 0;
      pointerFieldRef.current.vy = 0;
    }
    const elementById = new Map(displayElements.map((entry) => [entry.item.id, entry]));
    const orderEntries = (ids: string[]) => {
      const seen = new Set<string>();
      const result: typeof displayElements = [];
      ids.forEach((id) => {
        const entry = elementById.get(id);
        if (!entry || seen.has(id)) return;
        seen.add(id);
        result.push(entry);
      });
      displayElements.forEach((entry) => {
        if (seen.has(entry.item.id)) return;
        seen.add(entry.item.id);
        result.push(entry);
      });
      return result;
    };
    const sameViewportClass = lastLayoutWidthRef.current > 0
      && magnetViewportForWidth(lastLayoutWidthRef.current) === magnetViewportForWidth(boardWidth);
    const currentNavOrder = packNavAtRest && sameViewportClass && magnetsRef.current.size > 0
      ? orderMagnetsByVisualRows(
          [...magnetsRef.current.values()].filter((magnet) => elementById.has(magnet.id)),
        ).map((magnet) => magnet.id)
      : [];
    if (variant === 'nav' && currentNavOrder.length > 0) {
      navOrderRef.current = mergeVisibleMagnetOrder(navOrderRef.current, currentNavOrder);
    } else if (variant === 'nav' && navOrderRef.current.length === 0 && stored?.order?.length) {
      navOrderRef.current = stored.order;
    }
    const ordered = shouldShuffle
      ? shuffled(displayElements)
      : variant === 'nav'
        ? orderEntries(navOrderRef.current)
        : displayElements;
    const measured = ordered.map(({ item, element }) => ({
      id: item.id,
      width: element.offsetWidth,
      height: element.offsetHeight,
    }));
    const packing = magnetPacking(variant === 'nav', Number.parseFloat(getComputedStyle(board).getPropertyValue('--magnet-packing-gap')));
    const padding = packing.padding;
    const toggle = board.querySelector<HTMLElement>(`.${styles.boardToggle}`);
    const toggleBounds = toggle ? {
      x: toggle.offsetLeft - 4,
      y: toggle.offsetTop - 4,
      width: toggle.offsetWidth + 8,
      height: toggle.offsetHeight + 8,
    } : null;
    const packed = variant === 'home' ? packHomeMagnets(
      ordered.map(({ item, element }) => ({ id: item.id, width: element.offsetWidth, height: element.offsetHeight, column: item.home?.column ?? 0, part: item.home?.part ?? 'device' })),
      boardWidth,
      Math.min(Number.parseFloat(getComputedStyle(board).getPropertyValue('--shortcut-gap')) || 0, boardWidth * .03),
      Number.parseFloat(getComputedStyle(board).getPropertyValue('--shortcut-label-gap')) || 0,
      {
        top: (board.querySelector<HTMLElement>('[data-home-print="top"]')?.offsetHeight ?? 0) + 8,
        bottom: (board.querySelector<HTMLElement>('[data-home-print="bottom"]')?.offsetHeight ?? 0) + 32,
      },
      document.documentElement.dataset.themeDoorcomposition === 'preserved' ? 'spaced' : 'compact',
    ) : packMagnets(measured, {
      boardWidth,
      ...packing,
      firstRowRightInset: Math.max(packing.firstRowRightInset, toggleBounds ? boardWidth - padding - toggleBounds.x : 0),
      firstRowMinHeight: toggleBounds ? toggleBounds.y + toggleBounds.height - padding : 0,
      alignLastToRight: variant === 'nav' && viewportClass === 'wide' && !shouldShuffle
        && ordered.at(-1)?.item.id === 'nav-inventory',
    });
    const minimumHeight = variant === 'home' ? 0 : variant === 'nav' ? 78 : 112;
    const boardHeight = Math.max(packed.height, minimumHeight);
    const playHeight = boardHeight - (board.offsetHeight - board.clientHeight);
    const sameStoredSize = stored
      && Math.abs(stored.boardWidth - boardWidth) < 1
      && Math.abs(stored.boardHeight - boardHeight) < 1;
    // Play lets a magnet reach the edge. Only a packed layout has an inset.
    const restoreInset = playMode ? 0 : padding;
    const restoredPlacements = packed.placements.map((placement) => {
      const current = canReuseCurrent ? magnetsRef.current.get(placement.id) : null;
      const saved = packNavAtRest ? undefined : stored?.magnets[placement.id];
      const restoredX = current?.x
        ?? (sameStoredSize ? saved?.x : saved?.xPct === undefined ? undefined : saved.xPct * boardWidth);
      const restoredY = current?.y
        ?? (sameStoredSize ? saved?.y : saved?.yPct === undefined ? undefined : saved.yPct * boardHeight);
      if (restoredX === undefined || restoredY === undefined) return placement;
      return {
        ...placement,
        x: clamp(restoredX, restoreInset, boardWidth - restoreInset - placement.width),
        y: clamp(restoredY, restoreInset, (playMode ? playHeight : boardHeight) - restoreInset - placement.height),
      };
    });
    const blocksToggle = toggleBounds && restoredPlacements.some(placement => getAabbCollision(placement, toggleBounds));
    const resizedAtRest = !playMode && !packNavAtRest && (
      (stored && !sameStoredSize) || measured.some(item => {
        const previous = magnetsRef.current.get(item.id);
        return previous && (previous.width !== item.width || previous.height !== item.height);
      })
    );
    let placements = restoredPlacements;
    if (!playMode && (blocksToggle || (resizedAtRest && hasOverlappingPlacements(placements)))) {
      placements = packed.placements;
    } else if (blocksToggle && toggleBounds) {
      placements = clearMagnetObstacle(placements, toggleBounds, boardWidth, playHeight) ?? packed.placements;
    }

    board.style.height = `${boardHeight}px`;
    const next = new Map<string, KineticMagnet>();
    const placementById = new Map(placements.map((placement) => [placement.id, placement]));

    elements.forEach(({ item, element }) => {
      const placement = placementById.get(item.id);
      if (!placement) return;
      const previous = magnetsRef.current.get(item.id);
      const magnet: KineticMagnet = {
        id: item.id,
        element,
        x: placement.x,
        y: placement.y,
        width: placement.width,
        height: placement.height,
        vx: canReuseCurrent ? previous?.vx ?? 0 : 0,
        vy: canReuseCurrent ? previous?.vy ?? 0 : 0,
        mass: clamp((placement.width * placement.height) / 3_400, 0.75, 3.2),
        wobble: canReuseCurrent ? previous?.wobble ?? 0 : 0,
        wobbleVelocity: canReuseCurrent ? previous?.wobbleVelocity ?? 0 : 0,
        dragging: dragRef.current?.id === item.id && dragRef.current.pickedUp,
        solid: item.home?.part === 'device',
      };
      next.set(item.id, magnet);
      applyPosition(magnet);
    });

    magnetsRef.current = next;
    lastLayoutWidthRef.current = boardWidth;
    lastLayoutHeightRef.current = boardHeight;
    lastStorageKeyRef.current = storageKey;
    readyRef.current = true;
    setLayoutReady(true);
  }, [layoutItems, playMode, storageKey, variant]);

  useLayoutEffect(() => {
    let cancelled = false;
    let fontsReady = !document.fonts || document.fonts.status === 'loaded';
    let observedWidth = boardRef.current?.clientWidth ?? 0;
    const printSizes = new Map<Element, number>();
    let resizeFrame = 0;
    const run = (repack = false) => {
      if (!cancelled && fontsReady) {
        layout(false, !repack, variant === 'nav' && (!playMode || repack));
      }
    };
    readyRef.current = false;
    setLayoutReady(false);
    if (fontsReady) {
      run();
    } else {
      void document.fonts.ready.then(() => {
        fontsReady = true;
        run();
      });
    }
    const observer = new ResizeObserver((entries) => {
      let changed = false;
      for (const entry of entries) {
        if (entry.target === boardRef.current) {
          const nextWidth = boardRef.current?.clientWidth ?? 0;
          if (Math.abs(nextWidth - observedWidth) >= 0.5) changed = true;
          observedWidth = nextWidth;
        } else {
          const element = entry.target as HTMLElement;
          if (element.hasAttribute('data-home-print')) {
            if (printSizes.get(element) !== element.offsetHeight) changed = true;
            printSizes.set(element, element.offsetHeight);
            continue;
          }
          const magnet = magnetsRef.current.get(element.dataset.magnetId ?? '');
          if (magnet && (Math.abs(element.offsetWidth - magnet.width) >= 0.5 || Math.abs(element.offsetHeight - magnet.height) >= 0.5)) changed = true;
        }
      }
      // Layout writes the board height. Let this delivery finish before writing
      // so a material or font change cannot feed back into WebKit's observer.
      if (changed && !resizeFrame) {
        resizeFrame = requestAnimationFrame(() => {
          resizeFrame = 0;
          run();
        });
      }
    });
    // Initial placement and spacing can change without changing measured sizes.
    // Observe only packing channels, not unrelated theme edits.
    const packingSpacing = () => {
      const current = boardRef.current;
      if (!current) return '';
      const style = getComputedStyle(current);
      return variant === 'home'
        ? style.getPropertyValue('--shortcut-gap') + '/' + style.getPropertyValue('--shortcut-label-gap') + '/' + document.documentElement.dataset.themeDoorcomposition
        : style.getPropertyValue('--magnet-packing-gap');
    };
    let lastSpacing = packingSpacing();
    const themeObserver = new MutationObserver(() => {
      const next = packingSpacing();
      if (next === lastSpacing) return;
      lastSpacing = next;
      if (resizeFrame) cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        run(true);
      });
    });
    themeObserver.observe(document.documentElement, {
      attributes: true, attributeFilter: ['style', 'data-theme-doorcomposition'],
    });
    if (boardRef.current) {
      observer.observe(boardRef.current);
      if (variant === 'home') boardRef.current.querySelectorAll<HTMLElement>('[data-home-print]').forEach(element => {
        printSizes.set(element, element.offsetHeight);
        observer.observe(element, { box: 'border-box' });
      });
    }
    elementsRef.current.forEach((element) => observer.observe(element, { box: 'border-box' }));
    if (controlFocusRef.current && !magnetsRef.current.has(controlFocusRef.current)) controlFocusRef.current = null;
    if (controlPointerRef.current && !magnetsRef.current.has(controlPointerRef.current.id)) controlPointerRef.current = null;
    return () => {
      cancelled = true;
      cancelAnimationFrame(resizeFrame);
      observer.disconnect();
      themeObserver.disconnect();
    };
  }, [layout, playMode, variant]);

  useEffect(() => {
    if (shuffleVersion === previousShuffleVersionRef.current) return;
    previousShuffleVersionRef.current = shuffleVersion;
    layout(true, false);
    persist();
  }, [layout, persist, shuffleVersion]);

  useEffect(() => {
    if (variant === 'home' || !playMode || typeof window.DeviceOrientationEvent === 'undefined') return;
    const handleOrientation = (event: DeviceOrientationEvent) => {
      const field = tiltFieldRef.current;
      if (typeof event.gamma === 'number') {
        if (field.baselineGamma === null) field.baselineGamma = event.gamma;
        field.x = clamp((event.gamma - field.baselineGamma) / 30, -1, 1);
      }
      if (typeof event.beta === 'number') {
        if (field.baselineBeta === null) field.baselineBeta = event.beta;
        field.y = clamp((event.beta - field.baselineBeta) / 30, -1, 1);
      }
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => {
      window.removeEventListener('deviceorientation', handleOrientation);
      tiltFieldRef.current = { x: 0, y: 0, baselineGamma: null, baselineBeta: null };
    };
  }, [playMode, variant]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board || !playMode) {
      dropWavesRef.current = [];
      const surfaceGesture = surfaceGestureRef.current;
      if (surfaceGesture?.holdTimer !== null && surfaceGesture?.holdTimer !== undefined) {
        window.clearTimeout(surfaceGesture.holdTimer);
      }
      if (board && surfaceGesture) {
        try {
          if (board.hasPointerCapture(surfaceGesture.pointerId)) {
            board.releasePointerCapture(surfaceGesture.pointerId);
          }
        } catch {
          // Pointer capture may already be gone when play mode changes.
        }
      }
      surfaceGestureRef.current = null;
      pointerFieldRef.current = {
        ...pointerFieldRef.current,
        active: false,
        pressed: false,
        vx: 0,
        vy: 0,
      };
      magnetsRef.current.forEach((magnet) => {
        magnet.dragging = false;
        magnet.vx = 0;
        magnet.vy = 0;
        magnet.wobble = 0;
        magnet.wobbleVelocity = 0;
        delete magnet.element.dataset.dragging;
        applyPosition(magnet);
      });
      if (board) {
        delete board.dataset.dragging;
        delete board.dataset.pushing;
      }
      persist();
      return;
    }

    let frame = 0;
    let previousTime = performance.now();
    let settledLayout: typeof magnetsRef.current | undefined;
    const tick = (time: number) => {
      const dt = Math.min(Math.max((time - previousTime) / 1000, 0), 0.034);
      previousTime = time;
      const pointer = pointerFieldRef.current;
      const tilt = tiltFieldRef.current;
      // A relayout replaces the map. Until then a settled board needs no layout
      // reads, pairwise contact checks or style writes unless a force returns.
      if (settledLayout === magnetsRef.current && !motionDirtyRef.current
        && !pointer.active && !dragRef.current && !tilt.x && !tilt.y && !dropWavesRef.current.length) {
        frame = window.requestAnimationFrame(tick);
        return;
      }
      const width = board.clientWidth;
      // The resize observer restores the matching layout on the next frame.
      // Until then these positions belong to the previous board dimensions.
      if (!readyRef.current || width !== lastLayoutWidthRef.current) {
        frame = window.requestAnimationFrame(tick);
        return;
      }
      const magnets = [...magnetsRef.current.values()];
      const stepCount = Math.max(1, Math.min(4, Math.ceil(dt / (1 / 100))));
      const step = dt / stepCount;
      const height = board.clientHeight;
      let layoutChanged = false;

      for (let substep = 0; substep < stepCount; substep += 1) {
        const liftedId = dragRef.current?.pickedUp ? dragRef.current.id : null;
        magnets.forEach((magnet) => {
          if (!magnet.dragging && magnet.id !== liftedId && !controlIsActive(magnet.id)) {
            if (pointer.active && pointer.pressed) {
              const collision = getAabbCollision(
                {
                  x: pointer.x - PUSHER_SIZE / 2,
                  y: pointer.y - PUSHER_SIZE / 2,
                  width: PUSHER_SIZE,
                  height: PUSHER_SIZE,
                },
                magnet,
              );
              if (collision) {
                const correction = Math.max(collision.depth - 0.1, 0) * PUSHER_CONTACT_CORRECTION;
                if (correction > 0) {
                  if (magnet.solid) {
                    moveSolidDevice(magnet, magnets, { x: magnet.x + collision.normalX * correction, y: magnet.y + collision.normalY * correction }, board, controlIsActive);
                  } else {
                    magnet.x += collision.normalX * correction;
                    magnet.y += collision.normalY * correction;
                  }
                  layoutChanged = true;
                }

                const relativeNormalVelocity =
                  (magnet.vx - pointer.vx) * collision.normalX
                  + (magnet.vy - pointer.vy) * collision.normalY;
                const transferredSpeed = clamp(
                  -relativeNormalVelocity * (1 + COLLISION_RESTITUTION) * PUSHER_VELOCITY_TRANSFER,
                  0,
                  PUSHER_MAX_IMPULSE_SPEED,
                );
                if (transferredSpeed > 0) {
                  magnet.vx += collision.normalX * transferredSpeed;
                  magnet.vy += collision.normalY * transferredSpeed;
                  kickWobble(magnet, clamp(transferredSpeed * 0.055, -38, 38));
                } else if (correction > 0) {
                  kickWobble(magnet, clamp(correction * 0.35, -12, 12));
                }
              }
            } else if (pointer.active) {
              const dx = magnet.x + magnet.width / 2 - pointer.x;
              const dy = magnet.y + magnet.height / 2 - pointer.y;
              const distance = Math.hypot(dx, dy);
              if (distance > 0 && distance < 155) {
                const influence = (1 - distance / 155) ** 2;
                magnet.vx += (dx / distance) * influence * 24 * step;
                magnet.vy += (dy / distance) * influence * 24 * step;
                kickWobble(magnet, influence * 4 * step);
              }
            }

            magnet.vx += tilt.x * 72 * step;
            magnet.vy += tilt.y * 72 * step;
            const damping = Math.exp(-(magnet.solid ? HOME_MOTION.deviceDrag : variant === 'home' ? HOME_MOTION.drag : LINEAR_DRAG) * step);
            magnet.vx *= damping;
            magnet.vy *= damping;
            if (magnet.solid && Math.hypot(magnet.vx, magnet.vy) < HOME_MOTION.deviceRestSpeed) {
              // Static magnetic grip absorbs weak disturbances before they can creep.
              magnet.vx = 0;
              magnet.vy = 0;
            }
            if (magnet.solid) {
              const dx = magnet.vx * step, dy = magnet.vy * step;
              const movement = moveSolidDevice(magnet, magnets, { x: magnet.x + dx, y: magnet.y + dy }, board, controlIsActive);
              const own = movement.get(magnet)!;
              // Share residual momentum with a contacted housing, not a
              // radial force through the face. Resting contact stays damped.
              for (const [other, displacement] of movement) {
                if (other === magnet) continue;
                if (Math.abs(displacement.x) > 1e-6) {
                  const transfer = (magnet.vx - other.vx) * other.mass / (magnet.mass + other.mass);
                  if (transfer * displacement.x > 0) {
                    other.vx += transfer * magnet.mass / other.mass;
                    magnet.vx -= transfer;
                  }
                }
                if (Math.abs(displacement.y) > 1e-6) {
                  const transfer = (magnet.vy - other.vy) * other.mass / (magnet.mass + other.mass);
                  if (transfer * displacement.y > 0) {
                    other.vy += transfer * magnet.mass / other.mass;
                    magnet.vy -= transfer;
                  }
                }
              }
              if (Math.abs(own.x - dx) > .001) magnet.vx = 0;
              if (Math.abs(own.y - dy) > .001) magnet.vy = 0;
            } else {
              magnet.x += magnet.vx * step;
              magnet.y += magnet.vy * step;
            }

            const maxX = Math.max(width - magnet.width, 0);
            const maxY = Math.max(height - magnet.height, 0);
            if (magnet.x < 0 || magnet.x > maxX) {
              magnet.x = clamp(magnet.x, 0, maxX);
              magnet.vx *= -(variant === 'home' ? HOME_MOTION.edgeRestitution : EDGE_RESTITUTION);
              kickWobble(magnet, Math.sign(magnet.vx || 1) * Math.min(Math.abs(magnet.vx) * 0.09, 35));
            }
            if (magnet.y < 0 || magnet.y > maxY) {
              magnet.y = clamp(magnet.y, 0, maxY);
              magnet.vy *= -(variant === 'home' ? HOME_MOTION.edgeRestitution : EDGE_RESTITUTION);
              kickWobble(magnet, Math.sign(magnet.vy || 1) * Math.min(Math.abs(magnet.vy) * 0.09, 35));
            }
          }

          magnet.wobbleVelocity += -magnet.wobble * WOBBLE_SPRING * step;
          magnet.wobbleVelocity *= Math.exp(-WOBBLE_DAMPING * step);
          magnet.wobble += magnet.wobbleVelocity * step;
          if (Math.abs(magnet.wobble) < 0.02 && Math.abs(magnet.wobbleVelocity) < 0.08) {
            magnet.wobble = 0;
            magnet.wobbleVelocity = 0;
          }
        });

        const boardDiagonal = Math.hypot(width, height);
        dropWavesRef.current.forEach((wave) => {
          const waveAge = Math.max((time - wave.startedAt) / 1000, 0);
          const waveRadius = waveAge * DROP_WAVE_SPEED;
          magnets.forEach((magnet) => {
            if (magnet.dragging || controlIsActive(magnet.id) || magnet.id === wave.sourceId || wave.reached.has(magnet.id)) return;
            const dx = magnet.x + magnet.width / 2 - wave.x;
            const dy = magnet.y + magnet.height / 2 - wave.y;
            const distance = Math.max(Math.hypot(dx, dy), 0.001);
            if (distance > waveRadius) return;
            wave.reached.add(magnet.id);
            const falloff = 0.45 + 0.55 * (1 - clamp(distance / Math.max(boardDiagonal, 1), 0, 1));
            const impulse = DROP_WAVE_IMPULSE * wave.strength * falloff / magnet.mass;
            magnet.vx += (dx / distance) * impulse;
            magnet.vy += (dy / distance) * impulse;
            kickWobble(magnet, impulse * 0.7);
          });
        });
        dropWavesRef.current = dropWavesRef.current.filter((wave) =>
          time - wave.startedAt < ((boardDiagonal + 80) / DROP_WAVE_SPEED) * 1000,
        );

        for (let first = 0; first < magnets.length; first += 1) {
          const a = magnets[first]!;
          for (let second = first + 1; second < magnets.length; second += 1) {
            const b = magnets[second]!;
            // Device-device contact is already swept during every movement,
            // including pointer samples. Do not additionally apply the
            // lifted pressure path or a second, penetrating collision solve.
            if (a.solid && b.solid) continue;
            const aCenterX = a.x + a.width / 2;
            const aCenterY = a.y + a.height / 2;
            const bCenterX = b.x + b.width / 2;
            const bCenterY = b.y + b.height / 2;
            const dx = bCenterX - aCenterX;
            const dy = bCenterY - aCenterY;
            const distance = Math.max(Math.hypot(dx, dy), 0.001);
            const involvesLiftedMagnet = a.dragging
              || b.dragging
              || a.id === liftedId
              || b.id === liftedId;

            if (involvesLiftedMagnet) {
              const lifted = a.dragging || a.id === liftedId ? a : b;
              const resting = lifted === a ? b : a;
              const liftedCenterX = lifted.x + lifted.width / 2;
              const liftedCenterY = lifted.y + lifted.height / 2;
              const restingCenterX = resting.x + resting.width / 2;
              const restingCenterY = resting.y + resting.height / 2;
              let clearX = restingCenterX - liftedCenterX;
              let clearY = restingCenterY - liftedCenterY;
              let clearDistance = Math.hypot(clearX, clearY);
              if (clearDistance < 0.001) {
                clearX = lifted.id < resting.id ? -1 : 1;
                clearY = 0;
                clearDistance = 1;
              }
              const reachX = Math.max(
                ((lifted.width + resting.width) / 2) * LIFTED_PRESSURE_REACH,
                1,
              );
              const reachY = Math.max(
                ((lifted.height + resting.height) / 2) * LIFTED_PRESSURE_REACH,
                1,
              );
              const scaledDistance = Math.hypot(clearX / reachX, clearY / reachY);
              if (scaledDistance < 1) {
                const influence = (1 - scaledDistance) ** 1.15;
                const normalX = clearX / clearDistance;
                const normalY = clearY / clearDistance;
                const relativeApproach = lifted.vx * normalX + lifted.vy * normalY;
                // A separated, retreating home object must not move its
                // neighbor merely because it is still within a pressure radius.
                // Contact and deliberate approach remain part of the solver.
                if (variant === 'home' && !homeLiftedPressureApplies(lifted, resting, relativeApproach)) continue;
                const approachSpeed = Math.max(relativeApproach, 0);
                const approachMultiplier = 1 + (
                  clamp(approachSpeed / MAX_POINTER_SPEED, 0, 1)
                  * LIFTED_PRESSURE_APPROACH_GAIN
                );
                const pressureAcceleration = (
                  LIFTED_PRESSURE_ACCELERATION
                  * (variant === 'home' ? HOME_MOTION.pressure : 1)
                  * influence
                  * approachMultiplier
                ) / Math.max(resting.mass, 0.5);
                if (!controlIsActive(resting.id)) {
                  resting.vx += normalX * pressureAcceleration * step;
                  resting.vy += normalY * pressureAcceleration * step;
                  kickWobble(resting, influence * approachMultiplier * 14 * step);
                }
              }
              continue;
            }

            // A held magnet sits above the board, but every resting magnet stays
            // in the same surface physics layer. Pressure applied under the held
            // magnet can therefore propagate through coupling and hard contacts.
            const falloff = distance < SURFACE_RADIUS ? (1 - distance / SURFACE_RADIUS) ** 2 : 0;
            const surfaceCoupling = liftedId === null
              ? SURFACE_COUPLING
              : LIFTED_SURFACE_COUPLING;

            if (falloff > 0) {
              const aSpeed = Math.hypot(a.vx, a.vy);
              const bSpeed = Math.hypot(b.vx, b.vy);
              if (aSpeed > 45 && !b.dragging && !controlIsActive(b.id)) {
                const transfer = falloff * surfaceCoupling * step;
                b.vx += (a.vx + (dx / distance) * aSpeed * 0.2) * transfer;
                b.vy += (a.vy + (dy / distance) * aSpeed * 0.2) * transfer;
                kickWobble(b, aSpeed * falloff * 0.12 * step);
              }
              if (bSpeed > 45 && !a.dragging && !controlIsActive(a.id)) {
                const transfer = falloff * surfaceCoupling * step;
                a.vx += (b.vx - (dx / distance) * bSpeed * 0.2) * transfer;
                a.vy += (b.vy - (dy / distance) * bSpeed * 0.2) * transfer;
                kickWobble(a, -bSpeed * falloff * 0.12 * step);
              }
            }

            const collision = getAabbCollision(a, b);
            if (!collision) continue;
            const inverseMassA = a.dragging || controlIsActive(a.id) ? 0 : 1 / a.mass;
            const inverseMassB = b.dragging || controlIsActive(b.id) ? 0 : 1 / b.mass;
            const inverseMassTotal = inverseMassA + inverseMassB;
            if (inverseMassTotal === 0) continue;

            const correction = Math.max(collision.depth - 0.15, 0) * REST_CONTACT_CORRECTION;
            if (correction > 0) layoutChanged = true;
            const correct = (magnet: KineticMagnet, dx: number, dy: number) => {
              if (magnet.solid) moveSolidDevice(magnet, magnets, { x: magnet.x + dx, y: magnet.y + dy }, board, controlIsActive);
              else { magnet.x += dx; magnet.y += dy; }
            };
            correct(a, -collision.normalX * correction * (inverseMassA / inverseMassTotal), -collision.normalY * correction * (inverseMassA / inverseMassTotal));
            correct(b, collision.normalX * correction * (inverseMassB / inverseMassTotal), collision.normalY * correction * (inverseMassB / inverseMassTotal));

            const relativeNormalVelocity =
              (b.vx - a.vx) * collision.normalX +
              (b.vy - a.vy) * collision.normalY;
            if (relativeNormalVelocity >= 0) continue;
            const impulse = -(1 + COLLISION_RESTITUTION)
              * relativeNormalVelocity
              / inverseMassTotal;
            a.vx -= impulse * inverseMassA * collision.normalX;
            a.vy -= impulse * inverseMassA * collision.normalY;
            b.vx += impulse * inverseMassB * collision.normalX;
            b.vy += impulse * inverseMassB * collision.normalY;
            kickWobble(a, -Math.min(impulse * 0.08, 55));
            kickWobble(b, Math.min(impulse * 0.08, 55));

          }
        }

        // Contacts are solved after integration. Keep corrections inside the
        // home panel before painting, not one frame outside followed by a rebound.
        if (variant === 'home') for (const magnet of magnets) {
          if (magnet.dragging) continue;
          magnet.x = clamp(magnet.x, 0, Math.max(0, width - magnet.width));
          magnet.y = clamp(magnet.y, 0, Math.max(0, height - magnet.height));
        }
      }

      let isMoving = false;
      magnets.forEach((magnet) => {
        if (controlIsActive(magnet.id)) {
          magnet.vx = 0;
          magnet.vy = 0;
          magnet.wobble = 0;
          magnet.wobbleVelocity = 0;
        }
        const speed = Math.hypot(magnet.vx, magnet.vy);
        if (!magnet.dragging && speed < (magnet.solid ? HOME_MOTION.deviceRestSpeed : 1.25)) {
          magnet.vx = 0;
          magnet.vy = 0;
        }
        applyPosition(magnet);
        if (magnet.dragging
          || Math.hypot(magnet.vx, magnet.vy) > 3
          || Math.abs(magnet.wobble) > 0.05) {
          isMoving = true;
        }
      });

      settledLayout = !layoutChanged && magnets.every(magnet =>
        !magnet.dragging && !magnet.vx && !magnet.vy && !magnet.wobble && !magnet.wobbleVelocity)
        ? magnetsRef.current : undefined;
      if (layoutChanged || isMoving) {
        motionDirtyRef.current = true;
        settledSinceRef.current = 0;
      } else if (motionDirtyRef.current) {
        if (!settledSinceRef.current) settledSinceRef.current = time;
        if (time - settledSinceRef.current > 320) {
          motionDirtyRef.current = false;
          settledSinceRef.current = 0;
          persist();
        }
      }

      frame = window.requestAnimationFrame(tick);
    };
    frame = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frame);
      persist();
    };
  }, [controlIsActive, persist, playMode, variant]);

  useEffect(() => {
    const saveBeforeLeaving = () => persist();
    const saveBeforeViewportRelayout = () => {
      if (lastLayoutWidthRef.current <= 0 || lastLayoutHeightRef.current <= 0) return;
      persist(lastLayoutWidthRef.current, lastLayoutHeightRef.current);
    };
    const saveWhenHidden = () => {
      if (document.visibilityState === 'hidden') persist();
    };
    window.addEventListener('pagehide', saveBeforeLeaving);
    window.addEventListener('resize', saveBeforeViewportRelayout);
    document.addEventListener('visibilitychange', saveWhenHidden);
    return () => {
      window.removeEventListener('pagehide', saveBeforeLeaving);
      window.removeEventListener('resize', saveBeforeViewportRelayout);
      document.removeEventListener('visibilitychange', saveWhenHidden);
    };
  }, [persist]);

  const completeDrag = useCallback((pointerId: number, cancelled = false) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== pointerId) return;
    const magnet = magnetsRef.current.get(drag.id);
    if (magnet) {
      magnet.dragging = false;
      if (drag.moved && !cancelled) {
        const releaseDelay = Math.max((performance.now() - drag.lastTime) / 1000, 0);
        const releaseDecay = Math.exp(-releaseDelay * 9);
        const release = limitVector(
          drag.releaseVx * releaseDecay * (magnet.solid ? HOME_MOTION.deviceRelease : variant === 'home' ? HOME_MOTION.release : RELEASE_VELOCITY_SCALE),
          drag.releaseVy * releaseDecay * (magnet.solid ? HOME_MOTION.deviceRelease : variant === 'home' ? HOME_MOTION.release : RELEASE_VELOCITY_SCALE),
          MAX_RELEASE_SPEED,
        );
        magnet.vx = Math.abs(release.x) < RELEASE_DEAD_ZONE ? 0 : release.x;
        magnet.vy = Math.abs(release.y) < RELEASE_DEAD_ZONE ? 0 : release.y;
        const speed = Math.hypot(magnet.vx, magnet.vy);
        kickWobble(magnet, clamp((magnet.vy - magnet.vx * 0.2) * 0.024, -34, 34));
        const centerX = magnet.x + magnet.width / 2;
        const centerY = magnet.y + magnet.height / 2;
        dropWavesRef.current.push({
          sourceId: magnet.id,
          x: centerX,
          y: centerY,
          startedAt: performance.now(),
          strength: 0.65 + (speed / MAX_RELEASE_SPEED) * 0.55,
          reached: new Set([magnet.id]),
        });
        motionDirtyRef.current = true;
      } else if (cancelled) {
        magnet.vx = 0;
        magnet.vy = 0;
        motionDirtyRef.current = true;
      }
    }
    if (cancelled) itemsRef.current.find(item => item.id === drag.id)?.home?.onDrag?.();
    if (drag.moved) {
      suppressClickUntilRef.current.set(drag.id, performance.now() + CLICK_SUPPRESSION_MS);
    }
    delete drag.element.dataset.dragging;
    delete drag.element.dataset.pickedUp;
    if (boardRef.current) delete boardRef.current.dataset.dragging;
    dragRef.current = null;
    try {
      if (drag.captureTarget.hasPointerCapture(pointerId)) {
        drag.captureTarget.releasePointerCapture(pointerId);
      }
    } catch {
      // Pointer capture can already be gone after a browser gesture cancel.
    }
    persist();
  }, [persist, variant]);

  const updatePointerField = useCallback((
    board: HTMLDivElement,
    clientX: number,
    clientY: number,
    pressed: boolean,
  ) => {
    const point = boardPointFromClient(board, clientX, clientY);
    const previous = pointerFieldRef.current;
    const now = performance.now();
    const elapsed = clamp((now - previous.lastTime) / 1000, 1 / 240, 0.08);
    const velocity = previous.active
      ? limitVector(
          (point.x - previous.x) / elapsed,
          (point.y - previous.y) / elapsed,
          MAX_POINTER_SPEED,
        )
      : { x: 0, y: 0 };
    pointerFieldRef.current = {
      active: true,
      pressed,
      x: point.x,
      y: point.y,
      vx: velocity.x,
      vy: velocity.y,
      lastTime: now,
    };
  }, []);

  const completeSurfaceGesture = useCallback((pointerId: number) => {
    const gesture = surfaceGestureRef.current;
    if (!gesture || gesture.pointerId !== pointerId) return;
    if (gesture.holdTimer !== null) window.clearTimeout(gesture.holdTimer);
    const board = boardRef.current;
    if (board) {
      delete board.dataset.pushing;
      try {
        if (board.hasPointerCapture(pointerId)) {
          board.releasePointerCapture(pointerId);
        }
      } catch {
        // Capture can already be released by a browser scroll/cancel gesture.
      }
    }
    pointerFieldRef.current = {
      ...pointerFieldRef.current,
      active: false,
      pressed: false,
      vx: 0,
      vy: 0,
      lastTime: performance.now(),
    };
    surfaceGestureRef.current = null;
  }, []);

  // An immediate browser Back may interrupt React Router's intermediate
  // render, leaving the original Home board mounted. History traversal
  // must restore its ephemeral packed state even in that case. Never do
  // this for the persistent navigation or catalog boards.
  useEffect(() => {
    if (variant !== 'home') return;
    const resetOnReturn = () => {
      const drag = dragRef.current;
      if (drag) completeDrag(drag.pointerId, true);
      const gesture = surfaceGestureRef.current;
      if (gesture) completeSurfaceGesture(gesture.pointerId);
      for (const item of itemsRef.current) item.home?.onDrag?.();
      layout(false, false);
    };
    const restoreCachedPage = (event: PageTransitionEvent) => {
      if (event.persisted) resetOnReturn();
    };
    window.addEventListener('popstate', resetOnReturn);
    window.addEventListener('pageshow', restoreCachedPage);
    return () => {
      window.removeEventListener('popstate', resetOnReturn);
      window.removeEventListener('pageshow', restoreCachedPage);
    };
  }, [variant, layout, completeDrag, completeSurfaceGesture]);

  useEffect(() => {
    if (!playMode) return;
    const handlePointerEnd = (event: PointerEvent) => {
      if (controlPointerRef.current?.pointer === event.pointerId) controlPointerRef.current = null;
      completeDrag(event.pointerId, event.type === 'pointercancel');
      completeSurfaceGesture(event.pointerId);
    };
    const handleBlur = () => {
      controlPointerRef.current = null;
      controlFocusRef.current = null;
      const drag = dragRef.current;
      if (drag) completeDrag(drag.pointerId, true);
      const surfaceGesture = surfaceGestureRef.current;
      if (surfaceGesture) completeSurfaceGesture(surfaceGesture.pointerId);
    };
    window.addEventListener('pointerup', handlePointerEnd, true);
    window.addEventListener('pointercancel', handlePointerEnd, true);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('pointerup', handlePointerEnd, true);
      window.removeEventListener('pointercancel', handlePointerEnd, true);
      window.removeEventListener('blur', handleBlur);
    };
  }, [completeDrag, completeSurfaceGesture, playMode]);

  useEffect(() => {
    const board = boardRef.current;
    if (!board || !playMode) return;

    const keepInteractiveTouchGesture = (event: TouchEvent) => {
      if ((dragRef.current?.pickedUp || surfaceGestureRef.current?.active) && event.cancelable) {
        event.preventDefault();
      }
    };

    board.addEventListener('touchmove', keepInteractiveTouchGesture, { passive: false });
    return () => {
      board.removeEventListener('touchmove', keepInteractiveTouchGesture);
    };
  }, [playMode]);

  const handlePointerDown = (event: ReactPointerEvent<MagnetElement>, id: string, handle?: HTMLButtonElement) => {
    if (!playMode || !event.isPrimary || event.button !== 0 || dragRef.current) return;
    if (variant === 'home' && (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)) return;
    if (variant === 'home') suppressClickUntilRef.current.delete(id);
    const magnet = magnetsRef.current.get(id);
    const board = boardRef.current;
    if (!magnet || !board) return;
    const now = performance.now();
    const boardRect = board.getBoundingClientRect();
    const pointerScale = {
      x: boardRect.width > 0 ? board.offsetWidth / boardRect.width : 1,
      y: boardRect.height > 0 ? board.offsetHeight / boardRect.height : 1,
    };
    const element = event.currentTarget;
    const captureTarget = handle ?? element;
    const immediatePickup = !handle && variant !== 'home';
    magnet.dragging = immediatePickup;
    magnet.vx = 0;
    magnet.vy = 0;
    if (immediatePickup) element.dataset.pickedUp = 'true';
    dragRef.current = {
      id,
      pointerId: event.pointerId,
      element,
      captureTarget,
      pickedUp: immediatePickup,
      // iOS Safari can report page coordinates inconsistently after pointer
      // capture on a deeply scrolled document. Client coordinates stay in one
      // viewport coordinate space and therefore cannot accumulate scrollY.
      startPointer: { x: event.clientX, y: event.clientY },
      lastPointer: { x: event.clientX, y: event.clientY },
      lastTime: now,
      releaseVx: 0,
      releaseVy: 0,
      origin: { x: magnet.x, y: magnet.y },
      pointerScale,
      moved: false,
    };
    // WebKit synthesizes a native click only if touch down is left alone.
    // The browser implicitly captures the touch until we claim a real drag.
    if (event.pointerType === 'touch') return;
    // Pointer pickup is a direct-manipulation state, not keyboard focus.
    // Clear any existing keyboard focus and suppress native pointer focusing so
    // a held magnet never needs a CSS rule that merely hides a focus ring.
    if (document.activeElement instanceof HTMLElement && element.contains(document.activeElement)) document.activeElement.blur();
    if (event.cancelable) event.preventDefault();
    try {
      captureTarget.setPointerCapture(event.pointerId);
    } catch {
      // Window-level pointer cleanup still completes the drag if capture is unavailable.
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<MagnetElement>) => {
    const drag = dragRef.current;
    const board = boardRef.current;
    if (!playMode || !drag || drag.pointerId !== event.pointerId || !board) return;
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      completeDrag(event.pointerId);
      return;
    }
    const magnet = magnetsRef.current.get(drag.id);
    if (!magnet) return;
    const distance = Math.hypot(
      event.clientX - drag.startPointer.x,
      event.clientY - drag.startPointer.y,
    );
    if (!drag.moved && distance < DRAG_THRESHOLD) return;
    magnet.dragging = true;
    if (!drag.moved) {
      if (!drag.pickedUp) {
        drag.pickedUp = true;
        drag.element.dataset.pickedUp = 'true';
        if (document.activeElement instanceof HTMLElement && drag.element.contains(document.activeElement)) document.activeElement.blur();
      }
      if (event.pointerType === 'touch') {
        try { drag.captureTarget.setPointerCapture(event.pointerId); } catch { /* Window cleanup still owns release. */ }
      }
      drag.moved = true;
      itemsRef.current.find(item => item.id === drag.id)?.home?.onDrag?.();
      drag.element.dataset.dragging = 'true';
      board.dataset.dragging = 'true';
    }
    if (event.cancelable) event.preventDefault();
    const delta = {
      x: (event.clientX - drag.startPointer.x) * drag.pointerScale.x,
      y: (event.clientY - drag.startPointer.y) * drag.pointerScale.y,
    };
    const nextX = clamp(drag.origin.x + delta.x, 0, board.clientWidth - magnet.width);
    const nextY = clamp(drag.origin.y + delta.y, 0, board.clientHeight - magnet.height);
    const now = performance.now();
    const elapsed = clamp((now - drag.lastTime) / 1000, 1 / 240, 0.08);
    const frameDelta = {
      x: (event.clientX - drag.lastPointer.x) * drag.pointerScale.x,
      y: (event.clientY - drag.lastPointer.y) * drag.pointerScale.y,
    };
    const pointerVelocity = limitVector(
      frameDelta.x / elapsed,
      frameDelta.y / elapsed,
      MAX_POINTER_SPEED,
    );
    drag.releaseVx = drag.releaseVx * 0.38 + pointerVelocity.x * 0.62;
    drag.releaseVy = drag.releaseVy * 0.38 + pointerVelocity.y * 0.62;
    drag.lastPointer = { x: event.clientX, y: event.clientY };
    drag.lastTime = now;
    if (magnet.solid) {
      const movement = moveSolidDevice(magnet, [...magnetsRef.current.values()], { x: nextX, y: nextY }, board, controlIsActive);
      const own = movement.get(magnet)!;
      // Release velocity reflects actual travel, not a finger that kept
      // pushing into an immovable chain. Pushed devices receive the shove.
      const actual = limitVector(own.x / elapsed, own.y / elapsed, MAX_POINTER_SPEED);
      magnet.vx = actual.x;
      magnet.vy = actual.y;
      drag.releaseVx = Math.abs(own.x) < 1e-6 ? 0 : actual.x;
      drag.releaseVy = Math.abs(own.y) < 1e-6 ? 0 : actual.y;
      for (const [other, displacement] of movement) {
        if (other === magnet) continue;
        if (Math.abs(displacement.x) > 1e-6) other.vx = clamp(displacement.x / elapsed * .5, -MAX_POINTER_SPEED, MAX_POINTER_SPEED);
        if (Math.abs(displacement.y) > 1e-6) other.vy = clamp(displacement.y / elapsed * .5, -MAX_POINTER_SPEED, MAX_POINTER_SPEED);
        // The drag event can occur between animation frames. Paint every
        // displaced housing together so it never visually overlaps.
        applyPosition(other);
      }
    } else {
      magnet.x = nextX;
      magnet.y = nextY;
      magnet.vx = drag.releaseVx;
      magnet.vy = drag.releaseVy;
    }
    kickWobble(magnet, clamp((pointerVelocity.y - pointerVelocity.x * 0.25) * 0.025, -28, 28));
    motionDirtyRef.current = true;
    applyPosition(magnet);
  };

  const finishDrag = (event: ReactPointerEvent<MagnetElement>) => {
    // Claiming a moving touch on the button releases implicit capture from
    // its child label. That child's bubbling event is not the end of the drag.
    if (event.type === 'lostpointercapture' && event.target !== dragRef.current?.captureTarget) return;
    completeDrag(event.pointerId, event.type === 'pointercancel');
  };

  const handleClick = (event: ReactMouseEvent<MagnetElement>, id: string) => {
    const suppressUntil = suppressClickUntilRef.current.get(id) ?? 0;
    if (performance.now() < suppressUntil) {
      event.preventDefault();
      suppressClickUntilRef.current.delete(id);
    }
  };

  const handleBoardPointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!playMode
      || !event.isPrimary
      || event.button !== 0
      || dragRef.current
      || surfaceGestureRef.current
      || (event.target !== event.currentTarget && !(variant === 'home' && (event.target as Element).closest('[data-home-print]') && !(event.target as Element).closest('a,button,input,textarea,select')))) return;

    const board = event.currentTarget;
    const gesture: SurfaceGesture = {
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      startPointer: { x: event.clientX, y: event.clientY },
      lastPointer: { x: event.clientX, y: event.clientY },
      active: event.pointerType !== 'touch',
      holdTimer: null,
    };
    surfaceGestureRef.current = gesture;

    const activate = () => {
      const current = surfaceGestureRef.current;
      if (!current || current.pointerId !== gesture.pointerId || current.active) return;
      current.active = true;
      current.holdTimer = null;
      updatePointerField(board, current.lastPointer.x, current.lastPointer.y, true);
      board.dataset.pushing = 'true';
      try {
        board.setPointerCapture(current.pointerId);
      } catch {
        // Window cleanup still ends the gesture if capture is unavailable.
      }
    };

    if (gesture.active) {
      updatePointerField(board, event.clientX, event.clientY, true);
      board.dataset.pushing = 'true';
      if (event.cancelable) event.preventDefault();
      try {
        board.setPointerCapture(event.pointerId);
      } catch {
        // Window cleanup still ends the gesture if capture is unavailable.
      }
      return;
    }

    gesture.holdTimer = window.setTimeout(activate, TOUCH_PUSH_HOLD_MS);
  };

  const handleBoardPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!playMode || dragRef.current) return;
    const gesture = surfaceGestureRef.current;
    if (gesture && gesture.pointerId === event.pointerId) {
      gesture.lastPointer = { x: event.clientX, y: event.clientY };
      if (!gesture.active) {
        const distance = Math.hypot(
          event.clientX - gesture.startPointer.x,
          event.clientY - gesture.startPointer.y,
        );
        if (distance >= TOUCH_PUSH_CANCEL_DISTANCE) {
          if (gesture.holdTimer !== null) window.clearTimeout(gesture.holdTimer);
          pointerFieldRef.current.active = false;
          pointerFieldRef.current.pressed = false;
          surfaceGestureRef.current = null;
        }
        return;
      }

      if (event.pointerType === 'mouse' && event.buttons === 0) {
        completeSurfaceGesture(event.pointerId);
        return;
      }
      updatePointerField(event.currentTarget, event.clientX, event.clientY, true);
      if (event.cancelable) event.preventDefault();
      return;
    }

    if (variant === 'home' || event.pointerType !== 'mouse' || event.buttons !== 0) return;
    updatePointerField(event.currentTarget, event.clientX, event.clientY, false);
  };

  const handleBoardPointerLeave = () => {
    if (surfaceGestureRef.current) return;
    pointerFieldRef.current.active = false;
    pointerFieldRef.current.pressed = false;
    pointerFieldRef.current.vx = 0;
    pointerFieldRef.current.vy = 0;
  };

  const handlePlayModeChange = (nextPlayMode: boolean) => {
    if (variant === 'nav' && playMode && !nextPlayMode) {
      const visibleOrder = orderMagnetsByVisualRows(
        [...magnetsRef.current.values()],
      ).map((magnet) => magnet.id);
      navOrderRef.current = mergeVisibleMagnetOrder(navOrderRef.current, visibleOrder);
      persist();
    }
    onPlayModeChange(nextPlayMode);
  };

  return (
    <div
      ref={boardRef}
      data-enamel-surface={variant === 'home' ? undefined : 'board'}
      data-ui-owner="MagnetBoard"
      data-ui-role={variant==='home'?'homeBoard':variant==='nav'?'navigationBoard':'magnetBoard'}
      data-board-mount={mount}
      className={`${styles.board} ${styles[variant]} ${playMode ? styles.playMode : ''} ${className}`}
      style={{ visibility: layoutReady ? 'visible' : 'hidden' }}
      aria-label={ariaLabel}
      aria-busy={!layoutReady}
      data-ready={layoutReady ? 'true' : undefined}
      data-active={playMode ? 'true' : 'false'}
      onPointerDown={handleBoardPointerDown}
      onPointerMove={handleBoardPointerMove}
      onPointerLeave={handleBoardPointerLeave}
    >
      {variant === 'home' && homePrinting && <>
        <div data-home-print="top" className={styles.homePrintTop}>{homePrinting.top}</div>
        <div data-home-print="bottom" className={styles.homePrintBottom}>{homePrinting.bottom}</div>
      </>}
      {variant !== 'home' && <PhysicsToggle
        checked={playMode}
        onChange={handlePlayModeChange}
        className={styles.boardToggle}
      />}
      {items.map((item) => {
        if (isCompound(item, variant)) {
          const {customProperties,classes,content}=magnetFace(item,variant);
          return <div key={item.id}
            className={`${classes} ${styles.compound} ${item.controls ? styles.compoundWithControls : ''}`} style={customProperties}
            data-magnet-id={item.id} data-need-slug={item.needSlug} data-compound="true" data-ui-owner="MagnetBoard" data-ui-role="compoundMagnet" role="group" aria-label={`${item.label} controls`}
            ref={(element) => { if (element) elementsRef.current.set(item.id, element); else elementsRef.current.delete(item.id); }}
            onPointerDownCapture={(event) => {
              if (playMode && (event.target as Element).closest('[data-magnet-controls]')) controlPointerRef.current = { id: item.id, pointer: event.pointerId };
            }}
            onFocusCapture={(event) => {
              if ((event.target as Element).closest('[data-magnet-controls]')) controlFocusRef.current = item.id;
            }}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget as Node | null)) controlFocusRef.current = null;
            }}
            onPointerDown={(event) => {
              const handle = (event.target as Element).closest<HTMLButtonElement>('[data-magnet-handle]');
              if (handle) handlePointerDown(event, item.id, handle);
            }}
            onPointerMove={handlePointerMove} onPointerUp={finishDrag} onPointerCancel={finishDrag} onLostPointerCapture={finishDrag}
          >
            <div className={styles.compoundBody}>
              <button type="button" className={styles.compoundHandle} data-magnet-handle
                aria-label={item.ariaLabel} aria-haspopup={item.ariaHasPopup} aria-pressed={item.ariaPressed}
                onClick={(event) => {
                  handleClick(event, item.id);
                  if (!event.defaultPrevented) item.onActivate?.();
                }}>
                {content}
              </button>
              {item.controls ? <div className={styles.compoundControls} data-magnet-controls>{item.controls}</div> : null}
            </div>
            {item.actions ? <div className={styles.compoundActions} data-magnet-controls>{item.actions}</div> : null}
          </div>;
        }
        const bindings = {
          ref: (element: MagnetElement | null) => {
            if (element) elementsRef.current.set(item.id, element);
            else elementsRef.current.delete(item.id);
          },
          onPointerDown: (event: ReactPointerEvent<MagnetElement>) => handlePointerDown(event, item.id),
          onPointerMove: handlePointerMove,
          onPointerUp: finishDrag,
          onPointerCancel: finishDrag,
          onLostPointerCapture: finishDrag,
          onDragStart: (event: ReactDragEvent<MagnetElement>) => event.preventDefault(),
          onClick: (event: ReactMouseEvent<MagnetElement>) => handleClick(event, item.id),
        };

        return renderMagnetControl(item, variant, bindings);
      })}
    </div>
  );
}

/** A passive stock sample draws exactly the live MagnetBoard face, without
 * packing, drag handlers, navigation, persistence or a second physics board. */
export function MagnetBoardSample({label,play=false,className,children}: {label:string;play?:boolean;className?:string;children:ReactNode}) {
  return <div data-ui-owner="MagnetBoardSample" data-ui-role="boardPreview" data-enamel-surface="board" data-ready="true"
    className={[styles.board,styles.sample,play?styles.playMode:'',className].filter(Boolean).join(' ')}
    role="img" aria-label={label}>{children}</div>;
}

type MagnetVariant = 'content' | 'nav' | 'home';
type MagnetBindings = Pick<DOMAttributes<MagnetElement>,
  'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture' | 'onDragStart' | 'onClick'
> & { ref?: (element: MagnetElement | null) => void };

function isCompound(item: MagnetBoardItem, variant: MagnetVariant) {
  return variant === 'content' && Boolean(item.actions || item.controls);
}

/** Only movable boards supply pointer, click suppression and measurement bindings. */
function renderMagnetControl(item: MagnetBoardItem, variant: MagnetVariant, bindings?: MagnetBindings) {
  const { classes, customProperties, content } = magnetFace(item, variant);
  const shared = {
    className: classes,
    style: customProperties,
    'data-magnet-id': bindings ? item.id : undefined,
    'data-ui-owner': 'MagnetBoard',
    'data-ui-role': variant==='home'?'homeMagnet':variant==='nav'?'navigationMagnet':'wordMagnet',
    'data-pending': item.pending ? 'true' : undefined,
    'data-need-slug': item.needSlug,
    'aria-label': item.ariaLabel,
    'aria-current': item.active ? ('page' as const) : undefined,
    'aria-pressed': !item.to && item.selected !== undefined ? item.selected : undefined,
    'aria-expanded': item.ariaExpanded,
    'aria-haspopup': item.ariaHasPopup,
    'aria-controls': item.ariaControls,
    draggable: false,
    ...bindings,
  };
  if (item.graphic && item.to) {
    return <Link key={item.id} to={item.to} state={item.state} {...shared} className={styles.graphicMagnet}
      onClick={event => {
        bindings?.onClick?.(event);
        if (!event.defaultPrevented) item.onGraphicLinkActivate?.(event);
      }}>
      {item.graphic}
    </Link>;
  }
  if (variant === 'home' && item.home && item.to) {
    const object = item.home;
    return <Link key={item.id} to={item.to} state={item.state} {...shared}
      className={styles.homeObject}
      data-home-part={object.part}
      data-shortcut-link={object.part === 'device' ? '' : undefined}
      data-pressed={object.part==='device' ? Boolean(object.pressed) : undefined}
      onPointerDown={event => { bindings?.onPointerDown?.(event); object.onPointerDown?.(event); }}
      onPointerUp={event => { bindings?.onPointerUp?.(event); object.onPointerUp?.(event); }}
      onPointerCancel={event => { bindings?.onPointerCancel?.(event); object.onPointerCancel?.(event); }}
      onPointerLeave={object.onPointerLeave}
      onClick={event => { bindings?.onClick?.(event); if (!event.defaultPrevented) object.onClick?.(event); }}>
      {object.content}
    </Link>;
  }
  if (item.to) return <Link key={item.id} to={item.to} state={item.state} {...shared}>{content}</Link>;
  return <button key={item.id} type="button" {...shared} onClick={event => {
    bindings?.onClick?.(event);
    if (!event.defaultPrevented) item.onActivate?.();
  }}>{content}</button>;
}

function magnetFace(item: MagnetBoardItem, variant: MagnetVariant) {
  const compound = isCompound(item, variant);
  const iconUrl = item.needSlug ? assetPath(`icons/needs/${item.needSlug}.svg`) : item.iconUrl;
  const customProperties = {
    '--magnet-tilt': `${variant === 'home' ? 0 : getMagnetTilt(item.id)}deg`,
    ...(iconUrl ? { '--magnet-icon': `url("${iconUrl}")` } : {}),
  } as CSSProperties;
  const classes = [
    styles.magnet,
    item.needSlug ? needArt.face : '',
    item.kind === 'feeling' && iconUrl ? styles.printedFeeling : '',
    styles[item.tone ?? 'quiet'],
    styles[item.kind ?? 'default'],
    item.detail ? styles.hasDetail : '',
    item.active || item.selected ? styles.active : '',
  ].filter(Boolean).join(' ');
  const content = (
    <>
      {item.icon ? <span className={styles.icon} aria-hidden="true">{item.icon}</span> : null}
      <span className={styles.label} data-magnet-label="">
        {item.label}
        {item.detail ? <span className={styles.detail}>{item.detail}</span> : null}
      </span>
      {compound && item.annotation !== undefined ? <span className={styles.compoundAnnotation} aria-hidden="true">{item.annotation}</span> : null}
      {item.badge ? <span className={styles.badge}>{item.badge}</span> : null}
      {variant === 'content' && item.selected !== undefined ? (
        <SelectionMark selected={item.selected} variant="magnet" boxed={item.kind === 'need'}
          compact={compound && Boolean(item.controls)} stockInk={item.kind === 'need' || item.kind === 'feeling'} />
      ) : null}
    </>
  );
  return {customProperties,classes,content};
}

type CatalogKind = 'need' | 'feeling' | 'fauxFeeling';
type CatalogWord = { slug: string; title: string };
type CatalogOptions = Pick<MagnetBoardItem, 'ariaLabel' | 'ariaHasPopup' | 'onActivate' | 'badge' | 'detail' | 'selected' | 'tone'>;

/** Keep the catalog identity when a word opens a local preview or selects a value. */
export function catalogMagnetItem(kind: CatalogKind, word: CatalogWord, options: CatalogOptions & { id?: string } = {}): MagnetBoardItem {
  const collection = kind === 'need' ? 'needs' : kind === 'feeling' ? 'feelings' : 'faux-feelings';
  return {
    id: `${collection}-${word.slug}`,
    label: word.title,
    to: options.onActivate ? undefined : `/${collection}/${word.slug}`,
    kind: kind === 'fauxFeeling' ? 'default' : kind,
    tone: 'selection',
    needSlug: kind === 'need' ? word.slug : undefined,
    iconUrl: kind === 'feeling' ? assetPath(`icons/feelings/${word.slug}.svg`) : undefined,
    ...options,
  };
}

/** Fixed rows leave swipes to the surrounding editor, card or sheet. */
export function MagnetRow({ children, onMouseDown }: { children: ReactNode; onMouseDown?: DOMAttributes<HTMLDivElement>['onMouseDown'] }) {
  return <div className={`${styles.board} ${styles.inlineRow}`} data-ready="true" onMouseDown={onMouseDown}>{children}</div>;
}

export function CatalogMagnet({ kind, word, ...options }: CatalogOptions & { kind: CatalogKind; word: CatalogWord }) {
  return renderMagnetControl(catalogMagnetItem(kind, word, options), 'content');
}

export function MagnetSpecimen({ item, artwork, label, className, style }: {
  item: MagnetBoardItem; artwork?: ReactNode; label?: string; className?: string; style?: CSSProperties;
}) {
  const { classes, customProperties, content } = magnetFace(item, 'content');
  return <span data-ui-owner="MagnetBoard" data-ui-role="wordMagnet" data-need-slug={item.needSlug}
    data-magnet-specimen="" className={[classes, className].filter(Boolean).join(' ')} style={{ ...customProperties, ...style }}
    role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true}>{artwork}{content}</span>;
}
