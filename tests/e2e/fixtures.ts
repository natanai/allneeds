import { attachUiAudit } from './uiAuditCapture';
import { expect, test as base, type Locator, type Page } from '@playwright/test';

const reviewedSharedStrategies = [
  { id: 37, title: 'Read a character driven novel', body: 'Read a story whose characters feel meaningful.', needIds: ['connection'], visibility: 'public', contributor: { name: 'Nat', location: 'Missouri' } },
  { id: 36, title: 'Play a social video game', body: 'Play with other people or spend time with familiar characters.', needIds: ['connection'], visibility: 'public', contributor: { name: 'Nat', location: 'Missouri' } },
  { id: 16, title: 'Call a parent', body: 'Call a parent you trust and let yourself hear their care.', needIds: ['support'], visibility: 'public', contributor: { name: 'Nat', location: 'Missouri' } },
  { id: 10, title: 'Call a friend', body: 'Trust us, they want to hear from you <3', needIds: ['connection', 'support'], visibility: 'public', contributor: { name: 'Nat', location: 'Missouri' } },
];

export async function routeReviewedSharedStrategies(page: Page) {
  await page.unroute('https://backend.allneeds.app/api/strategies/feed**');
  await page.route('https://backend.allneeds.app/api/strategies/feed**', (route) => route.fulfill({
    status: 200,
    contentType: 'application/json',
    body: JSON.stringify({ status: 'ok', strategies: reviewedSharedStrategies }),
  }));
}

export const test = base.extend({
  page: async ({ page }, use, info) => {
    const finishAudit = await attachUiAudit(page, info);
    await page.route('https://backend.allneeds.app/api/strategies/feed**', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ status: 'ok', strategies: [] }),
      });
    });
    try { await use(page); } finally { await finishAudit(); }
  },
});

export { expect };

/** Scroll a packed word clear of the fixed app bar and action area. */
export async function revealWordControl(control: Locator) {
  await expect(control).toBeVisible();
  await expect.poll(() => control.evaluate((element) => {
    element.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const { x, y, width, height } = element.getBoundingClientRect();
    return element.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  })).toBe(true);
}

/** Review tests may arrive from Words or resume a saved composer. */
export async function openCheckInReview(page: Page) {
  const next = page.getByRole('button', { name: 'Continue to your words', exact: true });
  if (await next.isVisible()) await next.click();
  await expect(page.getByRole('heading', { name: 'Your check-in', exact: true })).toBeVisible();
}
