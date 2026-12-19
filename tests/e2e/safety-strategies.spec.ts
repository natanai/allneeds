import { expect, test } from './fixtures';
import submissions from '../../src/data/userStrategies.json' with { type: 'json' };

test('without a feed Safety shows only the submitted cards with their authors', async ({ page }) => {
  await page.goto('/needs/safety');
  const deck = page.locator('[data-strategy-deck]');
  const expected = submissions.filter(card => card.needs.some(need => need.slug === 'safety'));
  await expect(deck.locator('article h3')).toHaveText(expected.map(card => card.title));
  await expect(deck.getByLabel('Strategy contributor').first()).toContainText('Autumn');
  await expect(deck.locator('[aria-label="Strategy citation"]')).toHaveCount(0);
});

test('an empty Need without a feed still supports writing a personal strategy', async ({ page }) => {
  await page.goto('/needs/connection');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  await expect(page.locator('[data-strategy-deck]')).toHaveCount(0);
  await expect(page.getByText('No shared strategies have been added for this need yet.')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Shuffle', exact: true })).toHaveCount(0);
  await expect(page.getByLabel('Strategy name', { exact: true })).toBeEditable();
});

test('removing a catalog card leaves an existing Inventory copy readable and private', async ({ page }) => {
  const timestamp = '2026-08-24T10:00:00.000Z';
  const entry = {
    id: 'saved-card', title: 'Saved example', description: 'My saved copy.',
    need: 'Rest', needSlug: 'rest', needSlugs: ['rest'], tags: ['rest'],
    personal: false, sourceNeedPage: 'rest', strategySlug: 'floor-starfish',
    createdAt: timestamp, visibility: 'private',
  };
  await page.goto('/needs/rest');
  await page.evaluate(({ entry, timestamp }) => {
    localStorage.setItem('allneeds.v2.inventory', JSON.stringify({
      schemaVersion: 1, savedAt: timestamp, data: { items: [entry] },
    }));
  }, { entry, timestamp });
  await page.reload();
  await expect(page.locator('[data-strategy-deck]')).toHaveCount(0);
  await page.getByRole('link', { name: 'Inventory, 1 strategy' }).click();
  const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
  await bag.getByRole('button', { name: /^Rest, 1 saved/ }).click();
  const folder = bag.getByRole('region', { name: 'Rest strategies' });
  await expect(folder.getByRole('heading', { name: entry.title })).toBeVisible();
  await expect(folder.getByText(entry.description)).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('allneeds.v2.inventory')!).data.items)).toEqual([entry]);
});
