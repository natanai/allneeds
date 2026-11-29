import { expect, test } from './fixtures';

test.describe('need strategy deck', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/needs/support');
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

  test('sizes the physical card to its content and stays stable while scrolling', async ({ page }) => {
    const activeCard = page.locator('[data-strategy-deck] article[data-position="active"]');
    await expect(activeCard).toBeVisible();

    const before = await activeCard.evaluate((element) => element.getBoundingClientRect().height);
    expect(before).toBeGreaterThanOrEqual(190);
    expect(await activeCard.evaluate(el => el.scrollHeight <= el.clientHeight + 2)).toBe(true);

    await page.evaluate(() => window.scrollBy(0, 260));
    const after = await activeCard.evaluate((element) => element.getBoundingClientRect().height);
    expect(Math.abs(after - before)).toBeLessThan(1);
  });

  test('keeps the previous fixed-height deck with the original panels recipe', async ({ page }) => {
    await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
    const panel = page.getByRole('dialog', { name: 'Customizer' });
    await panel.getByLabel('Preset', { exact: true }).selectOption('Classic');
    await panel.getByRole('button', { name: 'Close customizer' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme-surfaces', 'panels');
    const card = page.locator('[data-strategy-deck] article[data-position="active"]');
    expect(await card.evaluate(el => el.getBoundingClientRect().height)).toBeGreaterThan(350);
  });
});
