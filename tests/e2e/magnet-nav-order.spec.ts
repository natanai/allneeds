import type { Locator } from '@playwright/test';

import { NAV_REST_PACKING } from '../../src/components/magnets/magnetMath';
import { expect, test } from './fixtures';

type PositionedMagnet = {
  id: string;
  centerX: number;
  centerY: number;
  height: number;
};

async function visualOrder(board: Locator) {
  const magnets = board.locator('[data-magnet-id]');
  const positioned: PositionedMagnet[] = [];

  for (let index = 0; index < await magnets.count(); index += 1) {
    const magnet = magnets.nth(index);
    const box = await magnet.boundingBox();
    expect(box, `magnet ${index} should have a rendered box`).not.toBeNull();
    positioned.push({
      id: (await magnet.getAttribute('data-magnet-id'))!,
      centerX: box!.x + box!.width / 2,
      centerY: box!.y + box!.height / 2,
      height: box!.height,
    });
  }

  const typicalHeight = [...positioned]
    .map((magnet) => magnet.height)
    .sort((a, b) => a - b)[Math.floor(positioned.length / 2)] ?? 44;
  const rows: Array<{ centerY: number; magnets: PositionedMagnet[] }> = [];

  [...positioned]
    .sort((a, b) => a.centerY - b.centerY)
    .forEach((magnet) => {
      const row = rows.find((candidate) =>
        Math.abs(candidate.centerY - magnet.centerY) <= typicalHeight * 0.72,
      );
      if (!row) {
        rows.push({ centerY: magnet.centerY, magnets: [magnet] });
        return;
      }
      row.magnets.push(magnet);
      row.centerY = row.magnets.reduce((sum, item) => sum + item.centerY, 0) / row.magnets.length;
    });

  return rows
    .sort((a, b) => a.centerY - b.centerY)
    .flatMap((row) => row.magnets.sort((a, b) => a.centerX - b.centerX))
    .map((magnet) => magnet.id);
}

test('nav Play order becomes the compact grid order and survives reload', async ({ page }) => {
  const runtimeProblems: string[] = [];
  page.on('pageerror', (error) => runtimeProblems.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' || message.type() === 'warning') {
      runtimeProblems.push(`${message.type()}: ${message.text()}`);
    }
  });

  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  const board = page.getByLabel('Primary navigation magnets');
  await expect(board).toHaveAttribute('data-ready', 'true');
  const playToggle = board.getByRole('switch');
  await expect(playToggle).toBeChecked();
  await expect(board).toHaveAttribute('data-active', 'true');

  const initialOrder = await visualOrder(board);
  const firstMagnet = board.locator('[data-magnet-id]').filter({
    has: page.getByText('+', { exact: true }),
  });
  const lastMagnet = board.locator(`[data-magnet-id="${initialOrder.at(-1)}"]`);

  const firstBox = await firstMagnet.boundingBox();
  const lastBox = await lastMagnet.boundingBox();
  expect(firstBox).not.toBeNull();
  expect(lastBox).not.toBeNull();
  await page.mouse.move(firstBox!.x + firstBox!.width / 2, firstBox!.y + firstBox!.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    lastBox!.x + lastBox!.width + firstBox!.width / 2 + 4,
    lastBox!.y + lastBox!.height / 2,
    { steps: 18 },
  );
  await page.mouse.up();

  await expect(firstMagnet).not.toHaveAttribute('data-dragging', 'true');
  await page.waitForTimeout(1_400);
  const arrangedOrder = await visualOrder(board);
  expect(arrangedOrder).not.toEqual(initialOrder);

  await playToggle.press('Space');
  await expect(board).toHaveAttribute('data-active', 'false');
  await expect.poll(() => visualOrder(board)).toEqual(arrangedOrder);
  // At desktop text size the satchel sets the height of one packed row.
  const satchelHeight = await board.locator('[data-magnet-id="nav-inventory"]').evaluate(el => (el as HTMLElement).offsetHeight);
  await expect(board).toHaveCSS('height', `${satchelHeight + 2 * NAV_REST_PACKING.padding}px`);

  await page.reload();
  await expect(board).toHaveAttribute('data-ready', 'true');
  await expect(playToggle).not.toBeChecked();
  await expect.poll(() => visualOrder(board)).toEqual(arrangedOrder);
  expect(runtimeProblems).toEqual([]);
});

for (const width of [820, 1440]) {
  test(`default desktop bag sits at the right edge with every navigation magnet enabled at ${width}px`, async ({page}) => {
    await page.setViewportSize({width,height:900});
    await page.addInitScript(() => {
      localStorage.setItem('nvcApp.navSettings', JSON.stringify({updatedAt:Date.now(),enabled:{
        home:true,customizer:true,journal:true,checkIn:true,inventory:true,observations:true,
        fauxFeelings:true,feelings:true,needs:true,bodyCues:true,journalDashboard:true,
      }}));
    });
    await page.goto('/');
    const board = page.getByLabel('Primary navigation magnets');
    await expect(board).toHaveAttribute('data-ready','true');
    await expect(board.locator('[data-magnet-id]')).toHaveCount(12);
    const positions = await board.evaluate(node => {
      const magnets = [...node.querySelectorAll<HTMLElement>('[data-magnet-id]')];
      const bag = magnets.find(m => m.dataset.magnetId === 'nav-inventory')!;
      const toggle = node.querySelector('[role="switch"]')!.getBoundingClientRect();
      const b = bag.getBoundingClientRect(), bounds = node.getBoundingClientRect();
      return {bagRight:b.right, boardRight:bounds.right, toggleLeft:toggle.left, bagTop:b.top,
        toggleBottom:toggle.bottom, othersRight:Math.max(...magnets.filter(m=>m!==bag).map(m=>m.getBoundingClientRect().right))};
    });
    expect(positions.bagRight).toBeGreaterThanOrEqual(positions.othersRight - 2);
    const right = positions.bagTop >= positions.toggleBottom ? positions.boardRight : positions.toggleLeft;
    expect(right - positions.bagRight).toBeLessThan(30);
    expect(right - positions.bagRight).toBeGreaterThanOrEqual(-2);
  });
}

test('existing wide Play layout keeps a user-positioned bag on the left', async ({page}) => {
  await page.setViewportSize({width:1440,height:900});
  await page.addInitScript(() => {
    localStorage.setItem('nvcApp.navSettings',JSON.stringify({updatedAt:Date.now(),enabled:{
      home:true,customizer:true,journal:false,checkIn:false,inventory:true,observations:false,
      fauxFeelings:false,feelings:false,needs:false,bodyCues:false,journalDashboard:false,
    }}));
    localStorage.setItem('magnetPositions:site-nav',JSON.stringify({layoutVersion:7,meta:{playActive:true},layouts:{wide:{
      boardWidth:1400,boardHeight:78,savedAt:'2026-12-12T00:00:00Z',
      order:['nav-inventory','nav-menu','nav-home','nav-customizer'],
      magnets:{'nav-inventory':{x:10,y:10,xPct:10/1400,yPct:10/78},
        'nav-menu':{x:150,y:10,xPct:150/1400,yPct:10/78},
        'nav-home':{x:240,y:10,xPct:240/1400,yPct:10/78},
        'nav-customizer':{x:330,y:10,xPct:330/1400,yPct:10/78}},
    }}}));
  });
  await page.goto('/');
  const board = page.getByLabel('Primary navigation magnets');
  await expect(board).toHaveAttribute('data-ready','true');
  expect((await visualOrder(board))[0]).toBe('nav-inventory');
});
