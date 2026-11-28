import { classicTheme, defaultTheme } from '../../src/features/customizer/customizerSettings';
import { expect, test } from './fixtures';

for (const width of [320, 390, 1280]) {
  test(`paper doorways share a baseline, plain labels and native destinations at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.goto('/');
    const main = page.locator('main');
    await expect(page.locator('html')).toHaveAttribute('data-theme-canvas', 'solid');
    const menu = page.getByLabel('Primary navigation magnets');
    await expect(menu).toHaveAttribute('data-ready', 'true');
    const panel = (await main.boundingBox())!;
    const nav = (await menu.boundingBox())!;
    expect(panel.y - nav.y - nav.height).toBeGreaterThanOrEqual(16);
    await expect(main).toHaveCSS('background-image', /linear-gradient/);
    await expect(menu).toHaveCSS('background-image', /linear-gradient/);

    let baseline: number | undefined;
    for (const path of ['observations', 'feelings', 'needs']) {
      const link = main.locator(`a[href="/${path}"]`);
      const art = link.locator(':scope > [aria-hidden="true"]');
      const caption = link.locator(':scope > span').last();
      const face = (await art.boundingBox())!;
      const label = (await caption.boundingBox())!;
      if (baseline === undefined) baseline = face.y + face.height;
      expect(Math.abs(face.y + face.height - baseline)).toBeLessThan(1);
      expect(label.y - face.y - face.height).toBeGreaterThan(0);
      expect(label.y - face.y - face.height).toBeLessThan(12);
      await expect(caption).toHaveCSS('text-decoration-line', 'none');
      await expect(art).toHaveText('');
      await link.focus();
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(new RegExp(`/${path}$`));
      await page.goBack();
    }
    const support = main.getByRole('link', { name: /alexithymia support/i });
    await expect(support).toHaveCSS('text-decoration-line', 'underline');
    const metrics = await support.evaluate(link => ({
      size: parseFloat(getComputedStyle(link).fontSize), height: link.getBoundingClientRect().height,
    }));
    const labelSize = await main.locator('a[href="/needs"] > span').last().evaluate(el => parseFloat(getComputedStyle(el).fontSize));
    expect(metrics.size).toBeLessThan(labelSize);
    expect(metrics.height).toBeGreaterThanOrEqual(44);
  });
}

test('first paint and live selection agree for an existing Classic profile and a new paper edit', async ({ page }) => {
  await page.addInitScript((values) => {
    if (!localStorage.getItem('nvcApp.theme')) {
      localStorage.setItem('nvcApp.theme', JSON.stringify({ preset: 'Default', values, roundness: 100, updatedAt: 8 }));
    }
  }, classicTheme);
  const root = page.locator('html');
  await page.route('**/assets/index-*.js', route => route.abort());
  await page.goto('/');
  await expect(root).toHaveAttribute('data-theme-canvas', 'wash');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#FFFFFF');
  await page.unroute('**/assets/index-*.js');
  await page.reload();
  await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
  const dialog = page.getByRole('dialog', { name: 'Customizer' });
  await expect(dialog.getByLabel('Preset', { exact: true })).toHaveValue('Classic');
  await dialog.getByLabel('Preset', { exact: true }).selectOption('Default');
  await expect(root).toHaveAttribute('data-theme-canvas', 'solid');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', defaultTheme.quiet);
  const swatch = dialog.getByRole('textbox', { name: 'Quiet emphasis', exact: true });
  await swatch.fill('#E8DFCE');
  await swatch.press('Enter');
  await page.route('**/assets/index-*.js', route => route.abort());
  await page.reload();
  await expect(root).toHaveAttribute('data-theme-canvas', 'solid');
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#E8DFCE');
});

test('switching materials remeasures resting magnets and preserves usable placements', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/needs');
  const nav = page.getByLabel('Primary navigation magnets');
  const boards = [nav, page.getByLabel('Needs magnet board', { exact: true })];
  for (const board of boards) {
    await board.getByRole('switch', { name: 'Disable magnet physics' }).locator('..').click();
    await expect(board.getByRole('switch')).not.toBeChecked();
  }
  await nav.getByRole('button', { name: 'Customizer' }).click();
  const preset = page.getByRole('dialog', { name: 'Customizer' }).getByLabel('Preset', { exact: true });
  for (const name of ['Refrigerator', 'Default', 'Matrix']) {
    await preset.selectOption(name);
    for (const target of boards) await expect.poll(() => target.evaluate(board => {
      const items = [...board.querySelectorAll<HTMLElement>('[data-magnet-id]')].map(el => ({
        x: parseFloat(el.style.getPropertyValue('--magnet-x')), y: parseFloat(el.style.getPropertyValue('--magnet-y')),
        width: el.offsetWidth, height: el.offsetHeight,
      }));
      return items.some((a, index) => items.slice(index + 1).some(b =>
        a.x < b.x + b.width - 1 && b.x < a.x + a.width - 1 &&
        a.y < b.y + b.height - 1 && b.y < a.y + a.height - 1));
    })).toBe(false);
  }
  expect(errors).toEqual([]);
});
