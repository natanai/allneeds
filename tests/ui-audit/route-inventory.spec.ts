import { test, expect } from '../e2e/fixtures';
import { routeMaterials, pageKeyForPath, type PageKey } from '../../src/app/routeMaterials';
import { themePresets } from '../../src/features/customizer/themePresets';

// Open each actual page, using the same production assets people load at home.
test.describe.configure({ mode: 'parallel' });

const records: Record<string, string> = {
  '/feelings/:slug': '/feelings/hurt', '/needs/:slug': '/needs/connection', '/faux-feelings/:slug': '/faux-feelings/abandoned',
  '*': '/missing-route',
};
const uniqueRoutes = Object.values(routeMaterials).map(({path}) => records[path] ?? path);
const catalogs = ['/feelings', '/needs', '/faux-feelings'];
const recipes = themePresets.filter(preset => !process.env.ALLNEEDS_UI_AUDIT_PRESET || preset.name === process.env.ALLNEEDS_UI_AUDIT_PRESET);

for (const preset of recipes) for (const width of [390, 1280]) {
  test('each route uses the shared site theme / ' + preset.name + ' / ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: width < 600 ? 844 : 900 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.goto('/');
    const nav = page.getByLabel('Primary navigation magnets');
    const panel = page.getByRole('dialog', { name: 'Customizer', exact: true });
    await nav.getByRole('button', { name: 'Customizer', exact: true }).click();
    await panel.getByLabel('Preset', { exact: true }).selectOption(preset.name);
    await panel.getByRole('button', { name: 'Close customizer' }).click();
    const routes = new Set(uniqueRoutes);
    // Record coverage is opt-in. Everyday branch review stays short and covers every different layout.
    if (process.env.ALLNEEDS_CATALOG_SWEEP === '1') {
      for (const catalog of catalogs) {
        await page.goto(catalog);
        const links = page.locator('main a[data-magnet-id]');
        await expect(links.first()).toBeAttached();
        for (const path of await links.evaluateAll(nodes => nodes.map(node => (node as HTMLAnchorElement).pathname))) {
          if (path.startsWith(catalog + '/')) routes.add(path);
        }
        routes.add(catalog + '/missing-record');
      }
    }
    for (const route of routes) await test.step(route, async () => {
      const key: PageKey = pageKeyForPath(route);
      await page.goto(route, { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-app-state', 'ready');
      await expect(page.locator('html')).toHaveAttribute('data-theme-surfaces', preset.options.surfaces);
      const main = page.getByRole('main');
      await expect(main).toHaveAttribute('data-page-key', key);
      await expect(main).toHaveAttribute('data-page-surface', routeMaterials[key].composition);
      await expect(main.locator('h1').first()).toBeAttached();
      const instrument = ['pageCheckIn', 'pageObservations', 'pageFeelings', 'pageNeeds'].includes(key) && preset.options.surfaces === 'adaptive';
      const frame = main.locator('[data-ui-owner="PageFrame"]').last();
      await expect(frame).toHaveAttribute('data-page-material', instrument ? 'device' : 'inherit');
      if (instrument) await expect(frame.locator('[data-page-part="display"]').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), route).toBe(true);
      if (!uniqueRoutes.includes(route)) return;
      if (process.env.ALLNEEDS_UI_SCREENSHOTS) {
        await page.evaluate(async () => { await document.fonts.ready; await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))); });
        await page.screenshot({ path: info.outputPath(key + '.png'), scale: 'css' });
      }
      await nav.getByRole('button', { name: 'Customizer', exact: true }).click();
      await expect(panel.getByLabel('Preset', {exact:true})).toHaveValue(preset.name);
      await expect(panel.getByRole('heading', {name:'Navigation',exact:true})).toBeVisible();
      await expect(panel.getByLabel('Page to customize')).toHaveCount(0);
      await panel.getByRole('button', {name:'Close customizer'}).click();
    });
    expect(errors).toEqual([]);
    console.log(preset.name + ' at ' + width + 'px: ' + routes.size + ' routes');
    await info.attach('routes', { body: JSON.stringify(Array.from(routes)), contentType: 'application/json' });
  });
}
