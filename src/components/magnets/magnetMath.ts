const TILT_STEPS = [-2, -1.25, -0.5, 0, 0.5, 1.25, 2] as const;

export type MagnetSize = {
  id: string;
  width: number;
  height: number;
};

export type MagnetPlacement = MagnetSize & {
  x: number;
  y: number;
};

export type Vector = {
  x: number;
  y: number;
};

export type CollisionBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type AabbCollision = {
  normalX: number;
  normalY: number;
  depth: number;
};

export type PackMagnetsOptions = {
  boardWidth: number;
  gapX?: number;
  gapY?: number;
  padding?: number;
  firstRowRightInset?: number;
  firstRowMinHeight?: number;
  /** Place the final item against its row's available right edge. */
  alignLastToRight?: boolean;
};

export const NAV_REST_PACKING = {
  padding: 10,
  gapX: 8,
  gapY: 10,
  firstRowRightInset: 38,
} as const;

/** One preset-controlled density scales both ordinary board recipes without
 * changing the measured touch targets, board inset or switch clearance. */
export function magnetPacking(navigation: boolean, gap: number) {
  const baseline = navigation ? NAV_REST_PACKING : { padding: 12, gapX: 12, gapY: 14, firstRowRightInset: 46 };
  const scale = Math.max(0, Number.isFinite(gap) ? gap : 12) / 12;
  return { ...baseline, gapX: Math.round(baseline.gapX * scale), gapY: Math.round(baseline.gapY * scale) };
}

export function stableHash(value: string): number {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function getMagnetTilt(id: string): number {
  return TILT_STEPS[stableHash(id) % TILT_STEPS.length] ?? 0;
}

export function limitVector(x: number, y: number, maximum: number): Vector {
  const magnitude = Math.hypot(x, y);
  if (magnitude === 0 || magnitude <= maximum) return { x, y };
  const scale = maximum / magnitude;
  return { x: x * scale, y: y * scale };
}

/**
 * Converts a movement measured in visual-viewport pixels into the board's
 * layout coordinate space. Mobile Safari can change the visual viewport while
 * a long board is scrolled, so drag math must depend on pointer deltas rather
 * than mixing client coordinates with absolute board positions.
 */
export function scalePointerDelta(
  x: number,
  y: number,
  layoutWidth: number,
  layoutHeight: number,
  visualWidth: number,
  visualHeight: number,
): Vector {
  const scaleX = visualWidth > 0 ? layoutWidth / visualWidth : 1;
  const scaleY = visualHeight > 0 ? layoutHeight / visualHeight : 1;
  return {
    x: x * scaleX,
    y: y * scaleY,
  };
}

/** Check restored positions only against items in the same vertical band. */
export function hasOverlappingPlacements(placements: readonly MagnetPlacement[]) {
  const sorted = [...placements].sort((a, b) => a.y - b.y);
  for (const [index, item] of sorted.entries()) {
    for (let next = index + 1; next < sorted.length; next += 1) {
      const other = sorted[next]!;
      if (other.y >= item.y + item.height) break;
      if (getAabbCollision(item, other)) return true;
    }
  }
  return false;
}

export function getAabbCollision(a: CollisionBox, b: CollisionBox): AabbCollision | null {
  const overlapX = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  if (overlapX <= 0 || overlapY <= 0) return null;

  const aCenterX = a.x + a.width / 2;
  const aCenterY = a.y + a.height / 2;
  const bCenterX = b.x + b.width / 2;
  const bCenterY = b.y + b.height / 2;

  if (overlapX < overlapY) {
    return {
      normalX: aCenterX <= bCenterX ? 1 : -1,
      normalY: 0,
      depth: overlapX,
    };
  }

  return {
    normalX: 0,
    normalY: aCenterY <= bCenterY ? 1 : -1,
    depth: overlapY,
  };
}

/** Restore a word clear of the switch without pushing a different saved word. */
export function clearMagnetObstacle(placements: MagnetPlacement[], obstacle: CollisionBox, width: number, height: number) {
  const occupied: CollisionBox[] = [obstacle, ...placements.filter(word => !getAabbCollision(word, obstacle))];
  const result: MagnetPlacement[] = [];
  for (const word of placements) {
    if (!getAabbCollision(word, obstacle)) {
      result.push(word);
      continue;
    }
    // The nearest free rectangle touches a board edge, another rectangle,
    // or one of the word's original coordinates on each axis.
    const xs = new Set([word.x, 0, width - word.width]);
    const ys = new Set([word.y, 0, height - word.height]);
    for (const box of occupied) {
      xs.add(box.x - word.width).add(box.x + box.width);
      ys.add(box.y - word.height).add(box.y + box.height);
    }
    let nearest: MagnetPlacement | undefined;
    let distance = Infinity;
    for (const y of ys) {
      if (y < 0 || y + word.height > height || (y - word.y) ** 2 >= distance) continue;
      for (const x of xs) {
        const delta = (x - word.x) ** 2 + (y - word.y) ** 2;
        if (x < 0 || x + word.width > width || delta >= distance) continue;
        const candidate = { ...word, x, y };
        if (occupied.some(box => getAabbCollision(box, candidate))) continue;
        nearest = candidate;
        distance = delta;
      }
    }
    if (!nearest) return null;
    occupied.push(nearest);
    result.push(nearest);
  }
  return result;
}

export function orderMagnetsByVisualRows<T extends MagnetPlacement>(
  magnets: T[],
  rowToleranceFactor = 0.72,
): T[] {
  if (magnets.length < 2) return [...magnets];
  const heights = magnets.map((magnet) => magnet.height).sort((a, b) => a - b);
  const typicalHeight = heights[Math.floor(heights.length / 2)] ?? 44;
  const rows: Array<{ centerY: number; magnets: T[] }> = [];

  [...magnets]
    .sort((a, b) => (a.y + a.height / 2) - (b.y + b.height / 2))
    .forEach((magnet) => {
      const centerY = magnet.y + magnet.height / 2;
      const row = rows.find((candidate) =>
        Math.abs(candidate.centerY - centerY) <= typicalHeight * rowToleranceFactor,
      );
      if (!row) {
        rows.push({ centerY, magnets: [magnet] });
        return;
      }
      row.magnets.push(magnet);
      row.centerY = row.magnets.reduce(
        (sum, item) => sum + item.y + item.height / 2,
        0,
      ) / row.magnets.length;
    });

  return rows
    .sort((a, b) => a.centerY - b.centerY)
    .flatMap((row) => row.magnets.sort((a, b) =>
      (a.x + a.width / 2) - (b.x + b.width / 2),
    ));
}

/**
 * Applies a newly arranged visible order without forgetting temporarily hidden
 * magnets. Hidden entries keep their previous slots while visible entries are
 * replaced, in order, with the user's latest top-to-bottom/left-to-right order.
 */
export function mergeVisibleMagnetOrder(
  previousOrder: string[],
  visibleOrder: string[],
): string[] {
  const uniqueVisible = [...new Set(visibleOrder)];
  if (!previousOrder.length) return uniqueVisible;

  const visible = new Set(uniqueVisible);
  const merged: string[] = [];
  let visibleIndex = 0;

  previousOrder.forEach((id) => {
    if (visible.has(id)) {
      const replacement = uniqueVisible[visibleIndex];
      visibleIndex += 1;
      if (replacement) merged.push(replacement);
      return;
    }
    merged.push(id);
  });

  while (visibleIndex < uniqueVisible.length) {
    merged.push(uniqueVisible[visibleIndex]!);
    visibleIndex += 1;
  }

  return [...new Set(merged)];
}

export function packMagnets(
  magnets: MagnetSize[],
  {
    boardWidth,
    gapX = 12,
    gapY = 14,
    padding = 16,
    firstRowRightInset = 0,
    firstRowMinHeight = 0,
    alignLastToRight = false,
  }: PackMagnetsOptions,
): { height: number; placements: MagnetPlacement[] } {
  const safeWidth = Math.max(boardWidth, padding * 2 + 1);
  const fullRightEdge = Math.max(safeWidth - padding, padding + 1);
  let cursorX = padding;
  let cursorY = padding;
  let rowHeight = 0;
  let maxBottom = padding;

  const placements = magnets.map((magnet) => {
    const width = Math.max(0, Math.min(magnet.width, safeWidth - padding * 2));
    const height = Math.max(0, magnet.height);
    const rightEdge = cursorY === padding
      ? Math.max(fullRightEdge - firstRowRightInset, padding + 1)
      : fullRightEdge;

    if (cursorX + width > rightEdge
      && (cursorX > padding || (cursorY === padding && firstRowRightInset > 0))) {
      cursorX = padding;
      cursorY += Math.max(rowHeight, cursorY === padding ? firstRowMinHeight : 0) + gapY;
      rowHeight = 0;
    }

    const placement = { ...magnet, width, height, x: cursorX, y: cursorY };
    cursorX += width + gapX;
    rowHeight = Math.max(rowHeight, height);
    maxBottom = Math.max(maxBottom, cursorY + height);
    return placement;
  });

  const last = placements.at(-1);
  if (alignLastToRight && last) {
    const rightEdge = last.y === padding ? fullRightEdge - firstRowRightInset : fullRightEdge;
    // Only move right within the already measured row, never over the switch
    // or another magnet. Restored Play coordinates still take precedence.
    last.x = Math.max(last.x, rightEdge - last.width);
  }
  return {
    height: Math.ceil(maxBottom + padding),
    placements,
  };
}

export function placementsOverlap(a: MagnetPlacement, b: MagnetPlacement, gap = 0): boolean {
  return !(
    a.x + a.width + gap <= b.x ||
    b.x + b.width + gap <= a.x ||
    a.y + a.height + gap <= b.y ||
    b.y + b.height + gap <= a.y
  );
}

/** Initial paired columns only; the existing solver owns subsequent motion. */
export function packHomeMagnets(
  magnets: (MagnetSize & { column: number; part: 'device' | 'caption' })[],
  boardWidth: number, gap: number, captionGap: number,
  printing = { top: 8, bottom: 32 },
  arrangement: 'compact' | 'spaced' = 'compact',
) {
  const columns = 3;
  const slotWidth = Math.max(0, ...magnets.map(m => m.width));
  const deviceHeight = Math.max(0, ...magnets.filter(m => m.part === 'device').map(m => m.height));
  const captionHeight = Math.max(0, ...magnets.filter(m => m.part === 'caption').map(m => m.height));
  // The legacy grouped layout is a different starting placement, not a
  // different kind of link or material. Extra spacing never pushes a body
  // beyond the available board; the editable gap remains additive when room permits.
  const room = Math.max(0, (boardWidth - 16 - slotWidth * columns) / (columns - 1) - gap);
  const spacing = arrangement === 'spaced' ? gap + Math.min(room, 80) : gap;
  const left = Math.max(0, (boardWidth - (slotWidth * columns + spacing * (columns - 1))) / 2);
  const placements = magnets.map(m => ({
    id: m.id, width: m.width, height: m.height,
    x: left + m.column * (slotWidth + spacing) + (slotWidth - m.width) / 2,
    y: m.part === 'device' ? printing.top + deviceHeight - m.height : printing.top + deviceHeight + captionGap,
  }));
  return { placements, height: printing.top + deviceHeight + captionGap + captionHeight + printing.bottom };
}

/**
 * Solid objects slide on the board, unlike lifted words. Sweep each axis
 * through contact gaps, including the full chain of bodies ahead, before
 * committing movement. A large pointer sample cannot tunnel through a body
 * or move the chain past a wall. This is a positional constraint used by
 * the same solver for direct manipulation, surface pushes and momentum.
 */
export function slideSolidMagnet<T extends MagnetPlacement>(
  body: T, solids: readonly T[], target: Vector, bounds: { width: number; height: number },
  isFixed: (other: T) => boolean = () => false,
): Map<T, Vector> {
  const before = solids.map(other => ({ other, x: other.x, y: other.y }));
  const moveAxis = (axis: 'x' | 'y', delta: number) => {
    if (Math.abs(delta) < 1e-6) return;
    const cross = axis === 'x' ? 'y' : 'x';
    const size = axis === 'x' ? 'width' : 'height';
    const crossSize = axis === 'x' ? 'height' : 'width';
    const sign = Math.sign(delta);
    const gap = (a: T, b: T) => sign > 0 ? b[axis] - a[axis] - a[size] : a[axis] - b[axis] - b[size];
    const contacts = (a: T) => solids.filter(b =>
      b !== a && gap(a, b) >= -1e-6 &&
      Math.min(a[cross] + a[crossSize], b[cross] + b[crossSize]) - Math.max(a[cross], b[cross]) > 1e-6
    ).sort((b, c) => gap(a, b) - gap(a, c));
    const capacity = (a: T, request: number): number => {
      const room = sign > 0 ? bounds[size] - a[size] - a[axis] : a[axis];
      let allowed = Math.max(0, Math.min(request, room));
      for (const b of contacts(a)) {
        const clearance = Math.max(0, gap(a, b));
        if (clearance >= allowed) break;
        allowed = Math.min(allowed, clearance + (isFixed(b) ? 0 : capacity(b, allowed - clearance)));
      }
      return allowed;
    };
    const push = (a: T, amount: number) => {
      if (amount < 1e-6) return;
      for (const b of contacts(a)) {
        const required = amount - Math.max(0, gap(a, b));
        if (required > 1e-6) push(b, required);
      }
      a[axis] += sign * amount;
    };
    push(body, capacity(body, Math.abs(delta)));
  };

  const dx = Math.min(Math.max(target.x, 0), Math.max(0, bounds.width - body.width)) - body.x;
  const dy = Math.min(Math.max(target.y, 0), Math.max(0, bounds.height - body.height)) - body.y;
  // Short alternating axis steps also let the object slide around corners
  // instead of taking a long L-shaped route during diagonal pointer motion.
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 8));
  for (let i = 0; i < steps; i += 1) {
    moveAxis('x', dx / steps);
    moveAxis('y', dy / steps);
  }
  return new Map(before.map(({ other, x, y }) => [other, { x: other.x - x, y: other.y - y }]));
}

/** Home solids and lifted captions interact through actual contact or a
 * deliberate approach. A retreating or stationary separated object does
 * not exert a phantom repulsion on the neighboring resting object. */
export function homeLiftedPressureApplies(lifted: MagnetPlacement, resting: MagnetPlacement, approachSpeed: number): boolean {
  return approachSpeed > 0 || getAabbCollision(lifted, resting) !== null;
}
