import type { Page } from '@playwright/test';
import { openInventoryOptions, expect, test } from '../e2e/fixtures';
import { pageKeyForPath, routeMaterials } from '../../src/app/routeMaterials';
import { themePresets, type ThemePreset } from '../../src/features/customizer/themePresets';

test.describe.configure({ mode: 'parallel' });

const examples: Record<string, string> = {
  '/feelings/:slug': '/feelings/hurt',
  '/needs/:slug': '/needs/connection',
  '/faux-feelings/:slug': '/faux-feelings/abandoned',
  '*': '/missing-route',
};
const templateRoutes = Object.values(routeMaterials).map(({ path }) => examples[path] ?? path);
const catalogs = ['/feelings', '/needs', '/faux-feelings'];
const recipes = themePresets.filter(preset => !process.env.ALLNEEDS_UI_AUDIT_PRESET || preset.name === process.env.ALLNEEDS_UI_AUDIT_PRESET);

async function checkRoute(page: Page, path: string, recipe: ThemePreset) {
  const key = pageKeyForPath(path);
  const main = page.getByRole('main');
  await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
  await expect(page.locator('html')).toHaveAttribute('data-theme-surfaces', recipe.options.surfaces);
  if (key === 'pageInventory') {
    const bag = page.getByRole('dialog', { name: 'Strategy inventory' });
    await expect(bag).toHaveAttribute('data-material-role', 'storage-case');
    await expect(bag.getByRole('main')).toHaveAccessibleName('Inventory');
    await expect(bag.locator('[data-material-role="pocket"]').first()).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme-storage', recipe.options.storage);
    expect(await bag.evaluate(element => element.scrollWidth <= innerWidth + 1)).toBe(true);
    return;
  }
  await expect(main).toHaveAttribute('data-page-key', key);
  await expect(main).toHaveAttribute('data-page-surface', routeMaterials[key].composition);
  await expect(main.locator('h1').first()).toHaveCSS('visibility', 'visible');
  const instrument = recipe.options.surfaces === 'adaptive' && ['pageCheckIn', 'pageObservations', 'pageFeelings', 'pageNeeds'].includes(key);
  const frame = main.locator('[data-ui-owner="PageFrame"]').last();
  await expect(frame).toHaveAttribute('data-page-material', instrument ? 'device' : 'inherit');
  if (instrument) await expect(frame.locator('[data-page-part="display"]').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), path).toBe(true);
}

for (const preset of recipes) for (const width of [390, 1280]) {
  test('each route uses the shared site theme / ' + preset.name + ' / ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    const launch = page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer', exact: true });
    const panel = page.getByRole('dialog', { name: 'Customizer', exact: true });
    const close = panel.getByRole('button', { name: 'Close customizer' });
    await launch.click();
    await panel.getByLabel('Preset', { exact: true }).selectOption(preset.name);
    await close.click();

    const checked = new Set<string>();
    for (const path of templateRoutes) await test.step(path, async () => {
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      await checkRoute(page, path, preset);
      if (process.env.ALLNEEDS_UI_SCREENSHOTS) {
        await page.evaluate(async () => {
          await document.fonts.ready;
          await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
        });
        await page.screenshot({ path: info.outputPath(pageKeyForPath(path) + '.png'), scale: 'css' });
      }
      if (path === '/inventory') {
        await openInventoryOptions(page);
        await page.getByRole('dialog', { name: 'Strategy inventory' }).getByRole('button', { name: 'Open customizer' }).click();
      } else await launch.click();
      await expect(panel.getByLabel('Preset', { exact: true })).toHaveValue(preset.name);
      await expect(panel.getByRole('heading', { name: 'Navigation', exact: true })).toBeVisible();
      await expect(panel.getByLabel('Page to customize')).toHaveCount(0);
      await close.click();
      checked.add(path);
    });

    // Discover the real catalog links. Follow them and return through browser
    // history, as a visitor would, so reviewing all records needs only three boots.
    if (process.env.ALLNEEDS_CATALOG_SWEEP === '1') for (const catalog of catalogs) {
      await page.goto(catalog);
      await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
      const links = page.locator('main a[data-magnet-id]');
      await expect(links.first()).toBeVisible();
      const paths = await links.evaluateAll(nodes => nodes.map(node => (node as HTMLAnchorElement).pathname));
      for (const path of new Set(paths)) {
        if (checked.has(path) || !path.startsWith(catalog + '/')) continue;
        await test.step(path, async () => {
          const link = page.locator('main a[data-magnet-id][href="' + path + '"]').first();
          await expect(link).toBeVisible();
          await link.press('Enter');
          await expect(page).toHaveURL(url => url.pathname === path);
          await checkRoute(page, path, preset);
          checked.add(path);
          await page.goBack();
          await expect(page).toHaveURL(url => url.pathname === catalog);
        });
      }
      const missing = catalog + '/missing-record';
      await page.goto(missing);
      await checkRoute(page, missing, preset);
      checked.add(missing);
    }
    expect(errors).toEqual([]);
    console.log(preset.name + ' at ' + width + 'px: ' + checked.size + ' routes');
    await info.attach('routes', { body: JSON.stringify([...checked]), contentType: 'application/json' });
  });
}
