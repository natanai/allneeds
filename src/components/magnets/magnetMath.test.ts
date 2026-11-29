import { describe, expect, it } from 'vitest';

import {
  clearMagnetObstacle,
  getAabbCollision,
  getMagnetTilt,
  limitVector,
  mergeVisibleMagnetOrder,
  NAV_REST_PACKING,
  orderMagnetsByVisualRows,
  packMagnets,
  packHomeMagnets,
  placementsOverlap,
  scalePointerDelta,
  stableHash,
} from './magnetMath';

describe('magnet math', () => {
  it('clears the switch while preserving a settled word immediately below it', () => {
    const switchBounds = { x: 150, y: 0, width: 50, height: 44 };
    const settled = { id: 'settled', x: 130, y: 45, width: 70, height: 44 };
    const blocked = { id: 'blocked', x: 120, y: 10, width: 60, height: 44 };
    const result = clearMagnetObstacle([blocked, settled], switchBounds, 200, 100);
    expect(result?.[0]).toEqual({ ...blocked, x: 90, y: 1 });
    expect(result?.[1]).toBe(settled);
    expect(clearMagnetObstacle([blocked], switchBounds, 60, 30)).toBeNull();
  });

  it('keeps a magnet identity deterministic across renders', () => {
    expect(stableHash('calm')).toBe(stableHash('calm'));
    expect(getMagnetTilt('calm')).toBe(getMagnetTilt('calm'));
  });

  it('keeps decorative tilt subtle', () => {
    for (const id of ['calm', 'sad', 'hopeful', 'bewildered', 'excited']) {
      expect(Math.abs(getMagnetTilt(id))).toBeLessThanOrEqual(2);
    }
  });

  it('packs magnets into non-overlapping rows and grows the board', () => {
    const result = packMagnets(
      [
        { id: 'one', width: 100, height: 44 },
        { id: 'two', width: 120, height: 44 },
        { id: 'three', width: 100, height: 52 },
      ],
      { boardWidth: 280, padding: 16, gapX: 12, gapY: 14 },
    );

    expect(result.height).toBeGreaterThan(100);
    for (let index = 0; index < result.placements.length; index += 1) {
      for (let other = index + 1; other < result.placements.length; other += 1) {
        expect(placementsOverlap(result.placements[index]!, result.placements[other]!)).toBe(false);
      }
    }
  });

  it('reserves the top-right corner for a shared board control', () => {
    const result = packMagnets(
      [
        { id: 'one', width: 100, height: 44 },
        { id: 'two', width: 100, height: 44 },
        { id: 'three', width: 100, height: 44 },
      ],
      { boardWidth: 360, padding: 16, gapX: 12, gapY: 14, firstRowRightInset: 48 },
    );

    expect(result.placements[2]?.y).toBeGreaterThan(16);
    expect(result.placements[2]?.x).toBe(16);
  });

  it('keeps the standard seven-magnet desktop navigation on one compact row', () => {
    const result = packMagnets([
      { id: 'home', width: 44, height: 44 },
      { id: 'customizer', width: 44, height: 44 },
      { id: 'journal', width: 150, height: 44 },
      { id: 'inventory', width: 175, height: 44 },
      { id: 'observations', width: 180, height: 44 },
      { id: 'feelings', width: 130, height: 44 },
      { id: 'needs', width: 100, height: 44 },
    ], { boardWidth: 960, ...NAV_REST_PACKING });

    expect(new Set(result.placements.map((placement) => placement.y))).toEqual(new Set([10]));
    expect(result.height).toBe(64);
  });

  it('places a wide first magnet below the reserved control instead of covering it', () => {
    const control = { id: 'control', x: 150, y: 12, width: 70, height: 34 };
    const result = packMagnets([{ id: 'wide', width: 210, height: 90 }], {
      boardWidth: 240, padding: 12, firstRowRightInset: 78, firstRowMinHeight: 34,
    });
    expect(placementsOverlap(result.placements[0]!, control)).toBe(false);
    expect(result.placements[0]!.y).toBeGreaterThanOrEqual(control.y + control.height);
    expect(result.placements[0]!.width).toBe(210);
  });

  it('reserves the full control height when a short first row wraps', () => {
    const control = { id: 'control', x: 150, y: 12, width: 70, height: 60 };
    const result = packMagnets([
      { id: 'small', width: 80, height: 20 },
      { id: 'wide', width: 210, height: 90 },
    ], { boardWidth: 240, padding: 12, firstRowRightInset: 78, firstRowMinHeight: 60 });
    expect(result.placements.every((placement) => !placementsOverlap(placement, control))).toBe(true);
    expect(result.placements[1]!.y).toBeGreaterThanOrEqual(control.y + control.height);
  });

  it('reads a loose nav arrangement as stable top-to-bottom, left-to-right order', () => {
    const ordered = orderMagnetsByVisualRows([
      { id: 'right', x: 120, y: 5, width: 90, height: 44 },
      { id: 'next-row', x: 0, y: 64, width: 90, height: 44 },
      { id: 'left', x: 8, y: 9, width: 90, height: 44 },
    ]);

    expect(ordered.map((magnet) => magnet.id)).toEqual(['left', 'right', 'next-row']);
  });

  it('keeps a newly arranged nav order while retaining temporarily hidden items', () => {
    expect(mergeVisibleMagnetOrder(
      ['home', 'journal', 'inventory', 'feelings', 'needs'],
      ['needs', 'home', 'feelings', 'inventory'],
    )).toEqual(['needs', 'journal', 'home', 'feelings', 'inventory']);
  });

  it('rest-packs a dragged nav arrangement without changing the user order', () => {
    const dragged = orderMagnetsByVisualRows([
      { id: 'home', x: 96, y: 10, width: 56, height: 44 },
      { id: 'menu', x: 220, y: 18, width: 56, height: 44 },
      { id: 'needs', x: 4, y: 2, width: 82, height: 44 },
      { id: 'observations', x: 8, y: 70, width: 148, height: 44 },
      { id: 'feelings', x: 176, y: 72, width: 104, height: 44 },
    ]);
    const userOrder = dragged.map((magnet) => magnet.id);
    const packed = packMagnets(
      userOrder.map((id) => {
        const magnet = dragged.find((candidate) => candidate.id === id)!;
        return { id, width: magnet.width, height: magnet.height };
      }),
      { boardWidth: 340, ...NAV_REST_PACKING },
    );

    expect(userOrder).toEqual(['needs', 'home', 'menu', 'observations', 'feelings']);
    expect(packed.placements.map((magnet) => magnet.id)).toEqual(userOrder);
    expect(packed.height).toBeLessThan(130);
  });

  it('deduplicates saved nav order and appends newly introduced magnets', () => {
    expect(mergeVisibleMagnetOrder(
      ['home', 'home', 'journal'],
      ['journal', 'home', 'observations'],
    )).toEqual(['journal', 'home', 'observations']);
  });

  it('caps a fling without changing its direction', () => {
    const limited = limitVector(1200, 1600, 1000);
    expect(limited.x).toBeCloseTo(600);
    expect(limited.y).toBeCloseTo(800);
  });

  it('projects pointer deltas into board layout space without an absolute scroll offset', () => {
    expect(scalePointerDelta(8, 16, 400, 1000, 320, 800)).toEqual({
      x: 10,
      y: 20,
    });
    expect(scalePointerDelta(8, 16, 400, 1000, 0, 0)).toEqual({
      x: 8,
      y: 16,
    });
  });

  it('finds the shallowest collision axis for a stable response', () => {
    expect(getAabbCollision(
      { x: 0, y: 0, width: 100, height: 50 },
      { x: 90, y: 5, width: 100, height: 50 },
    )).toEqual({ normalX: 1, normalY: 0, depth: 10 });
    expect(getAabbCollision(
      { x: 0, y: 0, width: 100, height: 50 },
      { x: 10, y: 45, width: 100, height: 50 },
    )).toEqual({ normalX: 0, normalY: 1, depth: 5 });
  });
});

it('packs independent home devices and labels on matching columns', () => {
  const items = Array.from({ length: 3 }, (_, column) => [
    { id: 'device' + column, width: 90, height: 126, column, part: 'device' as const },
    { id: 'caption' + column, width: 90, height: 32, column, part: 'caption' as const },
  ]).flat();
  const { placements, height } = packHomeMagnets(items, 306, 10, 9);
  expect(placements.map(m => [m.x, m.y])).toEqual([[8,8],[8,143],[108,8],[108,143],[208,8],[208,143]]);
  expect(height).toBe(207);
  const full = packHomeMagnets(items, 306, 10, 9, { top: 84, bottom: 90 });
  expect(full.placements[0]?.y).toBe(84);
  expect(full.placements[1]?.y).toBe(219);
  expect(full.height).toBe(341);
});
