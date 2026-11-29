import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [baseline, candidate, output = 'test-results/material-matrix'] = process.argv.slice(2);
if (!baseline || !candidate) throw new Error('Usage: node scripts/capture-material-matrix.mjs BASE_URL CANDIDATE_URL [OUTPUT]');
const presets = ['Default', 'Classic', 'Refrigerator', 'Pixel Art', 'Matrix', 'Blueprint', 'Win95'];
const viewports = [{ width: 390, height: 844 }, { width: 1280, height: 900 }];
const routes = ['/', '/feelings', '/needs', '/needs/safety', '/faux-feelings', '/observations', '/feelings/body-cues', '/feelings/emotions-wheel', '/alexithymia-support', '/inventory', '/feed', '/inventory/journal'];
const browser = await chromium.launch();
const report = [];
try {
  for (const [revision, url] of [['before', baseline], ['after', candidate]]) {
    for (const viewport of viewports) for (const preset of presets) {
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce', serviceWorkers: 'block' });
      try {
        const page = await context.newPage();
        const go = async route => {
          await page.goto(new URL(route, url).href);
          await page.locator('main').waitFor({ state: 'visible' });
          await page.evaluate(() => document.fonts.ready);
          await page.getByLabel('Primary navigation magnets').waitFor({ state: 'visible' });
        };
        await go('/');
        await page.getByLabel('Primary navigation magnets').getByRole('button', { name: 'Customizer' }).click();
        const panel = page.getByRole('dialog', { name: 'Customizer' });
        await panel.getByLabel('Preset', { exact: true }).selectOption(preset);
        await panel.getByRole('button', { name: 'Close customizer' }).click();
        const folder = join(output, revision, String(viewport.width), preset.replaceAll(' ', '-'));
        await mkdir(folder, { recursive: true });
        for (const route of routes) {
          await go(route);
          const metrics = await page.evaluate(() => ({
            title: document.title,
            scrollWidth: document.documentElement.scrollWidth,
            viewportWidth: innerWidth,
            arrangement: document.documentElement.dataset.themeSurfaces ?? 'original',
          }));
          const name = route === '/' ? 'home' : route.slice(1).replaceAll('/', '-');
          await page.screenshot({ path: join(folder, name + '.png'), animations: 'disabled' });
          await page.locator('main').scrollIntoViewIfNeeded();
          await page.screenshot({ path: join(folder, name + '-content.png'), animations: 'disabled' });
          report.push({ revision, preset, viewport, route, ...metrics, overflow: metrics.scrollWidth > metrics.viewportWidth + 1 });
        }
      } finally { await context.close(); }
    }
  }
} finally {
  await browser.close();
  await mkdir(output, { recursive: true });
  await writeFile(join(output, 'manifest.json'), JSON.stringify(report, null, 2) + '\n');
}
if (report.some(row => row.overflow)) process.exitCode = 1;
