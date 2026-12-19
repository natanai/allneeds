import { expect, test, routeReviewedSharedStrategies } from './fixtures';

test.describe('need strategy deck', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await routeReviewedSharedStrategies(page);
    await page.goto('/needs/support');
    await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  });

  test('supports keyboard and horizontal swipe navigation', async ({ page }) => {
    const deck = page.locator('[data-strategy-deck]');
    const activeCard = deck.locator('article[data-position="active"]');
    const activeTitle = activeCard.locator('h3');

    await expect(deck).toBeVisible();
    const inactiveCards = deck.locator('article:not([data-position="active"])');
    await expect(inactiveCards.first()).toHaveAttribute('inert', '');
    await expect(inactiveCards.first()).toHaveAttribute('aria-hidden', 'true');
    const firstTitle = await activeTitle.textContent();
    expect(firstTitle).toBeTruthy();

    await deck.focus();
    await page.keyboard.press('ArrowRight');
    await expect(activeTitle).not.toHaveText(firstTitle!);

    const secondTitle = await activeTitle.textContent();
    expect(secondTitle).toBeTruthy();

    await activeCard.scrollIntoViewIfNeeded();
    const box = await activeCard.boundingBox();
    expect(box).not.toBeNull();
    if (!box) return;

    const y = box.y + Math.min(120, box.height * 0.3);
    await page.mouse.move(box.x + box.width * 0.78, y);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width * 0.22, y, { steps: 6 });
    await page.mouse.up();

    await expect(activeTitle).not.toHaveText(secondTitle!);
  });

  test('strategy deck mode and reading copy share actual UI renderers', async ({page}) => {
    const deck = page.locator('[data-strategy-deck]');
    const active = deck.locator('article[data-position="active"]');
    await expect(active.locator('[data-deck-card-body] [data-ui-owner="PrintedNote"]')).toBeVisible();
    const list = page.getByRole('button',{name:'View all',exact:true});
    await expect(list.locator('[data-ui-owner="LineIcon"][data-glyph="list"]')).toBeVisible();
    await list.click();
    const stack = page.getByRole('button',{name:'View one at a time',exact:true});
    await expect(stack.locator('[data-ui-owner="LineIcon"][data-glyph="stack"]')).toBeVisible();
    await stack.click();
    await expect(list).toHaveAttribute('aria-pressed','false');
  });

  test('uses a tall stable card surface on a mobile viewport', async ({ page }) => {
    const activeCard = page.locator('[data-strategy-deck] article[data-position="active"]');
    await expect(activeCard).toBeVisible();

    const before = await activeCard.evaluate((element) => element.getBoundingClientRect().height);
    expect(before).toBeGreaterThan(350);

    await page.evaluate(() => window.scrollBy(0, 260));
    const after = await activeCard.evaluate((element) => element.getBoundingClientRect().height);
    expect(Math.abs(after - before)).toBeLessThan(1);
  });
});
