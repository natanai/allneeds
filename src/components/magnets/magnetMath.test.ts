import { describe, expect, it } from 'vitest';

import {
  clearMagnetObstacle,
  getAabbCollision,
  getMagnetTilt,
  hasOverlappingPlacements,
  limitVector,
  mergeVisibleMagnetOrder,
  NAV_REST_PACKING,
  magnetPacking,
  orderMagnetsByVisualRows,
  packMagnets,
  packHomeMagnets,
  slideSolidMagnet,
  homeLiftedPressureApplies,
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

it('scales both board packing recipes from the same magnet spacing', () => {
  expect(magnetPacking(true, 12)).toEqual(NAV_REST_PACKING);
  expect(magnetPacking(false, 12)).toEqual({ padding: 12, gapX: 12, gapY: 14, firstRowRightInset: 46 });
  for (const nav of [true, false]) {
    const compact = magnetPacking(nav, 4);
    const original = magnetPacking(nav, 12);
    expect(compact.gapX).toBeLessThan(original.gapX);
    expect(compact.gapY).toBeLessThan(original.gapY);
    expect(compact.padding).toBe(original.padding);
    expect(compact.firstRowRightInset).toBe(original.firstRowRightInset);
  }
});

it('centers intrinsic-width captions beneath their independent devices', () => {
  const items = [90, 90, 90].flatMap((width, column) => [
    { id: `device${column}`, width, height: 126, column, part: 'device' as const },
    { id: `caption${column}`, width: [78, 50, 30][column]!, height: 32, column, part: 'caption' as const },
  ]);
  const { placements } = packHomeMagnets(items, 306, 10, 9);
  for (let i = 0; i < 3; i++) {
    const device = placements[i * 2]!;
    const caption = placements[i * 2 + 1]!;
    expect(caption.width).toBe(items[i * 2 + 1]!.width);
    expect(caption.x + caption.width / 2).toBe(device.x + device.width / 2);
  }
  expect(hasOverlappingPlacements(placements)).toBe(false);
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
  const compact = packHomeMagnets(items, 800, 10, 9);
  const spaced = packHomeMagnets(items, 800, 10, 9, undefined, 'spaced');
  expect(spaced.placements[2]!.x - spaced.placements[0]!.x).toBeGreaterThan(compact.placements[2]!.x - compact.placements[0]!.x);
  expect(spaced.height).toBe(compact.height);
  expect(spaced.placements.map(p=>[p.width,p.height])).toEqual(compact.placements.map(p=>[p.width,p.height]));
  expect(hasOverlappingPlacements(spaced.placements)).toBe(false);
  const narrow = packHomeMagnets(items, 306, 10, 9, undefined, 'spaced');
  expect(narrow.placements).toEqual(placements);
});

describe('solid magnet contact', () => {
  const device = (id: string, x: number, y = 20) => ({ id, x, y, width: 80, height: 100 });
  const bounds = { width: 320, height: 320 };
  it('sweeps a fast drag through a chain without letting housings tunnel or cross a wall', () => {
    const a = device('a', 10), b = device('b', 110), c = device('c', 210);
    const solids = [a, b, c];
    slideSolidMagnet(a, solids, { x: 240, y: 20 }, bounds);
    expect([a.x, b.x, c.x]).toEqual([80, 160, 240]);
    expect(hasOverlappingPlacements(solids)).toBe(false);
    slideSolidMagnet(c, solids, { x: 0, y: 20 }, bounds);
    expect([a.x, b.x, c.x]).toEqual([0, 80, 160]);
    expect(hasOverlappingPlacements(solids)).toBe(false);
  });
  it('touches before pushing and can slide back immediately', () => {
    const a = device('a', 10), b = device('b', 110);
    const solids = [a, b];
    slideSolidMagnet(a, solids, { x: 30, y: 20 }, bounds);
    expect(b.x).toBe(110);
    const moved = slideSolidMagnet(a, solids, { x: 60, y: 20 }, bounds);
    expect([a.x, b.x]).toEqual([60, 140]);
    expect(moved.get(b)?.x).toBe(30);
    slideSolidMagnet(a, solids, { x: 25, y: 20 }, bounds);
    expect([a.x, b.x]).toEqual([25, 140]);
  });
  it('blocks against a held solid and allows movement around it', () => {
    const a = device('a', 10), b = device('b', 110);
    const solids = [a, b];
    slideSolidMagnet(a, solids, { x: 220, y: 20 }, bounds, other => other === b);
    expect([a.x, b.x]).toEqual([30, 110]);
    slideSolidMagnet(a, solids, { x: 30, y: 150 }, bounds, other => other === b);
    slideSolidMagnet(a, solids, { x: 220, y: 150 }, bounds, other => other === b);
    expect(a.x).toBeCloseTo(220);
    expect(a.y).toBeCloseTo(150);
    expect(b.x).toBe(110);
    expect(hasOverlappingPlacements(solids)).toBe(false);
  });
  it('handles corner slides and many mixed motion samples with no interpenetration', () => {
    const solids = [device('a', 10), device('b', 110), device('c', 210)];
    for (let i = 0; i < 120; i += 1) {
      const body = solids[i % 3]!;
      slideSolidMagnet(body, solids, { x: (i * 73) % 240, y: (i * 53) % 220 }, bounds);
      for (const a of solids) {
        expect(a.x).toBeGreaterThanOrEqual(-1e-6);
        expect(a.y).toBeGreaterThanOrEqual(-1e-6);
        expect(a.x + a.width).toBeLessThanOrEqual(bounds.width + 1e-6);
        expect(a.y + a.height).toBeLessThanOrEqual(bounds.height + 1e-6);
        for (const b of solids.filter(other => other !== a)) {
          expect(Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x,b.x) > 1e-5 &&
            Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y,b.y) > 1e-5).toBe(false);
        }
      }
    }
  });
});

describe('home lifted-object pressure',()=>{
  const device={id:'device',x:20,y:20,width:100,height:120};
  const caption={id:'caption',x:20,y:148,width:100,height:22};
  it('does not disturb a separated device when its caption moves away or rests',()=>{
    expect(homeLiftedPressureApplies(caption,device,-100)).toBe(false);
    expect(homeLiftedPressureApplies(caption,device,0)).toBe(false);
  });
  it('preserves deliberate approach and contact pressure',()=>{
    expect(homeLiftedPressureApplies(caption,device,100)).toBe(true);
    expect(homeLiftedPressureApplies({...caption,y:130},device,0)).toBe(true);
  });
});

describe('wide default navigation satchel packing', () => {
  const magnets = [...Array.from({length:11}, (_,i) => ({id:`nav-${i}`,width:84,height:44})),
    {id:'nav-inventory',width:64,height:50}];
  for (const boardWidth of [680, 960, 1600]) {
    it(`aligns the last magnet to the available right edge at ${boardWidth}px without overlaps`, () => {
      const options = {boardWidth, ...NAV_REST_PACKING, firstRowRightInset:60, firstRowMinHeight:44};
      const normal = packMagnets(magnets,options);
      const aligned = packMagnets(magnets,{...options,alignLastToRight:true});
      const bag = aligned.placements.at(-1)!;
      expect(bag.x + bag.width).toBe(boardWidth - options.padding - (bag.y === options.padding ? options.firstRowRightInset : 0));
      expect(aligned.placements.slice(0,-1)).toEqual(normal.placements.slice(0,-1));
      expect(aligned.placements.every(m => m.x >= options.padding && m.x + m.width <= boardWidth - options.padding)).toBe(true);
      expect(hasOverlappingPlacements(aligned.placements)).toBe(false);
      expect(aligned.height).toBe(normal.height);
    });
  }
});
