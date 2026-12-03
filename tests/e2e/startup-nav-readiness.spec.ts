import { expect, test } from './fixtures';

const remoteBootHosts = new Set([
  'backend.allneeds.app',
  'esm.sh',
  'bsky.social',
  'plc.directory',
]);

test('mounts the app beneath an opaque full-screen splash while local resources finish', async ({ page }) => {
  // Capture the mounted shell during boot in the same browser turn. The
  // production startup deadline can otherwise expire between driver assertions.
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const root = document.getElementById('root');
      const boot = document.getElementById('app-boot');
      if (!root?.querySelector('[aria-label="Primary navigation magnets"]') || !boot) return;
      const style = getComputedStyle(boot);
      const card = boot.querySelector('.app-boot__card')?.getBoundingClientRect();
      Object.assign(window, { bootMount: {
        state: document.documentElement.dataset.appState,
        rootOpacity: getComputedStyle(root).opacity,
        inert: root.inert,
        coverage: [style.position, style.top, style.right, style.bottom, style.left],
        cardVisible: Boolean(card && card.width > 0 && card.height > 0 && style.visibility === 'visible' && style.opacity === '1'),
        label: boot.querySelector('.app-boot__label')?.textContent,
      } });
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });

  let release!: () => void;
  const pendingResource = new Promise<void>(resolve => { release = resolve; });
  const resourceRequest = page.waitForRequest('**/icons/feature-observation-eye.svg');
  await page.route('**/icons/feature-observation-eye.svg', async route => {
    await pendingResource;
    await route.continue();
  });
  try {
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await resourceRequest;
    await expect.poll(() => page.evaluate(() => (window as Window & {bootMount?: unknown}).bootMount)).toEqual({
      state: 'loading', rootOpacity: '0', inert: true, coverage: ['fixed', '0px', '0px', '0px', '0px'],
      cardVisible: true, label: 'Getting everything ready…',
    });
  } finally {
    release();
  }
  const boot = page.locator('#app-boot');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.appState)).toBe('ready');
  await expect(page.locator('#root')).toHaveCSS('opacity', '1');
  await expect(page.locator('#root')).toHaveJSProperty('inert', false);
  await expect(page.getByRole('main').locator('h1').first()).toHaveCSS('visibility', 'visible');
  await expect(boot).toHaveCount(0);
  await expect(page.locator('[aria-label="Primary navigation magnets"]')).toHaveAttribute('data-ready', 'true');
});

test('fresh startup warms one public shared-strategy snapshot and keeps Play on by default', async ({ page }) => {
  const remoteRequests: string[] = [];
  page.on('request', (request) => {
    const url = new URL(request.url());
    if (remoteBootHosts.has(url.hostname)) remoteRequests.push(request.url());
  });

  await page.goto('/');
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.appState)).toBe('ready');

  await expect(page.locator('[aria-label="Primary navigation magnets"]')).toHaveAttribute('data-active', 'true');
  expect(remoteRequests).toHaveLength(1);
  const feedRequest = new URL(remoteRequests[0]);
  expect(feedRequest.hostname).toBe('backend.allneeds.app');
  expect(feedRequest.pathname).toBe('/api/strategies/feed');
  expect(Object.fromEntries(feedRequest.searchParams)).toEqual({
    scope: 'public',
    sort: 'recent',
    limit: '100',
  });
});

test('route and menu presentation state do not re-pack persistent nav geometry', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('magnetPositions:site-nav', JSON.stringify({
      layoutVersion: 7,
      layouts: {},
      meta: { playActive: false },
    }));
  });
  await page.goto('/');

  const board = page.locator('[aria-label="Primary navigation magnets"]');
  await expect(board).toHaveAttribute('data-ready', 'true');
  await expect(board).toHaveAttribute('data-active', 'false');

  const readCoordinates = () => board.locator('[data-magnet-id]').evaluateAll((elements) =>
    Object.fromEntries(elements.map((element) => {
      const id = element.getAttribute('data-magnet-id') ?? '';
      return [id, {
        x: (element as HTMLElement).style.getPropertyValue('--magnet-x'),
        y: (element as HTMLElement).style.getPropertyValue('--magnet-y'),
      }] as const;
    })),
  );

  const initialCoordinates = await readCoordinates();

  await page.locator('[data-magnet-id="nav-needs"]').click();
  await expect(page).toHaveURL(/\/needs\/?$/);
  await expect(board).toHaveAttribute('data-ready', 'true');
  expect(await readCoordinates()).toEqual(initialCoordinates);

  await page.locator('[data-magnet-id="nav-menu"]').click();
  await expect(page.locator('[data-magnet-id="nav-menu"]')).toHaveAttribute('aria-expanded', 'true');
  await expect(board).toHaveAttribute('data-ready', 'true');
  expect(await readCoordinates()).toEqual(initialCoordinates);
});

test('standalone emotion wheel cannot collapse or rewrite persistent nav geometry', async ({ page }) => {
  await page.addInitScript(() => {
    window.localStorage.setItem('magnetPositions:site-nav', JSON.stringify({
      layoutVersion: 7,
      layouts: {},
      meta: { playActive: true },
    }));
  });
  await page.goto('/feelings');

  let board = page.locator('[aria-label="Primary navigation magnets"]');
  await expect(board).toHaveAttribute('data-ready', 'true');
  await expect(board).toHaveAttribute('data-active', 'true');

  const readCoordinates = () => board.locator('[data-magnet-id]').evaluateAll((elements) =>
    Object.fromEntries(elements.map((element) => {
      const id = element.getAttribute('data-magnet-id') ?? '';
      return [id, {
        x: (element as HTMLElement).style.getPropertyValue('--magnet-x'),
        y: (element as HTMLElement).style.getPropertyValue('--magnet-y'),
      }] as const;
    })),
  );

  const initialCoordinates = await readCoordinates();

  await page.getByRole('link', { name: 'Open interactive emotions wheel' }).click();
  await expect(page).toHaveURL(/\/feelings\/emotions-wheel\/?$/);
  await expect(board).toHaveAttribute('data-ready', 'true');
  await page.waitForTimeout(500);
  expect(await readCoordinates()).toEqual(initialCoordinates);
  await page.locator('svg[aria-label="Interactive emotion and feeling wheel"] a[aria-label="Joyful"]').click();
  await expect(page).toHaveURL(/\/feelings\/joyful\/?$/);

  board = page.locator('[aria-label="Primary navigation magnets"]');
  await expect(board).toHaveAttribute('data-ready', 'true');
  expect(await readCoordinates()).toEqual(initialCoordinates);
});
