import { expect, test } from './fixtures';

test('reuses the startup strategy snapshot until Refresh is explicitly pressed', async ({ page }) => {
  let feedRequests = 0;
  await page.unroute('https://backend.allneeds.app/api/strategies/feed**');
  await page.route('https://backend.allneeds.app/api/strategies/feed**', async (route) => {
    feedRequests += 1;
    const strategies = feedRequests === 1
      ? [
          {
            id: 1,
            title: 'Newest first',
            body: 'Initial snapshot',
            visibility: 'public',
            addCount: 1,
            createdAt: '2026-08-25T12:00:00.000Z',
            contributor: { name: 'Nat', location: 'Missouri' },
            author: { handle: 'nathanael.ink', displayName: 'Account display name' },
          },
          { id: 2, title: 'Most added first', body: 'Same snapshot', visibility: 'public', addCount: 12, createdAt: '2026-08-24T12:00:00.000Z' },
        ]
      : [
          { id: 3, title: 'Explicitly refreshed strategy', body: 'New snapshot', visibility: 'public', addCount: 2, createdAt: '2026-08-25T13:00:00.000Z' },
        ];
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({ status: 'ok', strategies }),
    });
  });

  await page.goto('/feed');
  await expect(page.getByText('Newest first', { exact: true })).toBeVisible();
  await expect(page.getByText(/by Nat • Missouri/)).toBeVisible();
  await expect(page.getByText('@nathanael.ink', { exact: true })).toHaveCount(0);
  await expect(page.getByText('Account display name', { exact: true })).toHaveCount(0);
  expect(feedRequests).toBe(1);

  await page.getByLabel('Sort by').selectOption('popular');
  await expect(page.locator('section[aria-label="Shared strategies"] article h3').first()).toHaveText('Most added first');
  expect(feedRequests).toBe(1);

  await page.getByRole('button', { name: 'Refresh shared strategies', exact: true }).click();
  await expect(page.getByText('Explicitly refreshed strategy', { exact: true })).toBeVisible();
  await expect(page.getByText(/^Shared strategies refreshed at/)).toBeVisible();
  expect(feedRequests).toBe(2);

  await page.reload();
  await expect(page.getByText('Explicitly refreshed strategy', { exact: true })).toBeVisible();
  await expect(page.getByText(/^Last refreshed at/)).toBeVisible();
  expect(feedRequests).toBe(2);
});

test('an older Need match survives paging, a failed retry and switching to the list', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  let retries = 0;
  const requests: string[] = [];
  const base = { visibility: 'public', needIds: ['rest'], contributor: { name: 'Example' } };
  await page.route('https://backend.allneeds.app/api/strategies/feed**', async route => {
    const params = new URL(route.request().url()).searchParams;
    const need = params.get('need');
    const cursor = params.get('cursor');
    requests.push([need, cursor].join('/'));
    if (!need) return route.fulfill({ json: {
      status: 'ok', nextCursor: 'general',
      strategies: Array.from({ length: 100 }, (_, id) => ({ id, title: 'Unrelated', needIds: ['connection'] })),
    } });
    if (cursor && ++retries === 1) return route.abort();
    return route.fulfill({ json: {
      status: 'ok', nextCursor: cursor ? null : 'rest /2',
      strategies: cursor ? [{ ...base, id: 101, title: 'Older match' }] : [{ ...base, id: 100, title: 'First match' }],
    } });
  });
  await page.goto('/needs/rest');
  const active = page.locator('[data-strategy-deck] [data-position="active"] h3');
  await expect(active).toHaveText('First match');
  const more = page.getByRole('button', { name: 'Load more strategies' });
  await more.click();
  await expect(page.getByText('Could not load more strategies. Try again.')).toBeVisible();
  await expect(active).toHaveText('First match');
  await more.click();
  await expect(more).toHaveCount(0);
  await expect(active).toHaveText('First match');
  await page.getByRole('button', { name: 'View all' }).click();
  await expect(page.locator('[data-strategy-deck] article h3')).toHaveText(['First match', 'Older match']);
  expect(requests).toEqual(['/', 'rest/', 'rest/rest /2', 'rest/rest /2']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('feed pages reuse the snapshot, deduplicate records and reset on Refresh', async ({ page }) => {
  let requests = 0;
  await page.route('https://backend.allneeds.app/api/strategies/feed**', async route => {
    requests++;
    const cursor = new URL(route.request().url()).searchParams.get('cursor');
    const card = { id: 5, title: 'First', addCount: 0 };
    return route.fulfill({ json: {
      status: 'ok', nextCursor: cursor ? null : 'older',
      strategies: cursor ? [card, { id: 3, title: 'Older', addCount: 45 }] : [card],
    } });
  });
  await page.goto('/feed');
  const more = page.getByRole('button', { name: 'Load more strategies' });
  await expect(more).toBeVisible();
  await page.reload();
  await more.click();
  const titles = page.getByRole('feed').locator('article h3');
  await expect(titles).toHaveText(['First', 'Older']);
  await page.getByLabel('Sort by').selectOption('popular');
  await expect(titles).toHaveText(['Older', 'First']);
  expect(requests).toBe(2);
  await page.getByRole('button', { name: 'Refresh shared strategies' }).click();
  await expect(titles).toHaveText(['First']);
  await expect(more).toBeVisible();
  expect(requests).toBe(3);
});

test('a pending feed does not hold the local tools behind the boot screen', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route('https://backend.allneeds.app/api/strategies/feed**', async route => {
    await pending;
    await route.fulfill({ json: { status: 'ok', strategies: [] } });
  });
  try {
    await page.goto('/needs/rest', { waitUntil: 'domcontentloaded' });
    await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
    await expect(page.locator('html')).toHaveAttribute('data-app-preload', 'ready');
    await page.getByLabel('Strategy name', { exact: true }).fill('Draft');
  } finally {
    release();
  }
  await expect(page.getByText('No shared strategies have been added for this need yet.')).toBeVisible();
  await expect(page.getByLabel('Strategy name', { exact: true })).toHaveValue('Draft');
});
