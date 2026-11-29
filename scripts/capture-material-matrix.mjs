import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const [baseline, candidate, output = 'test-results/material-matrix'] = process.argv.slice(2);
if (!baseline || !candidate) throw new Error('Usage: node scripts/capture-material-matrix.mjs BASE_URL CANDIDATE_URL [OUTPUT]');
const presets = ['Default', 'Classic', 'Refrigerator', 'Pixel Art', 'Matrix', 'Blueprint', 'Win95'];
const viewports = [{ width: 390, height: 844 }, { width: 1280, height: 900 }];
const routes = ['/', '/feelings', '/feelings/hurt', '/needs', '/needs/connection', '/needs/safety', '/faux-feelings', '/faux-feelings/abandoned', '/observations', '/feelings/body-cues', '/feelings/emotions-wheel', '/alexithymia-support', '/inventory', '/feed', '/inventory/journal'];
const browser = await chromium.launch();
const report = [];
try {
  for (const [revision, url] of [['before', baseline], ['after', candidate]]) {
    for (const viewport of viewports) for (const preset of presets) {
      const context = await browser.newContext({ viewport, reducedMotion: 'reduce', serviceWorkers: 'block' });
      try {
        // Synthetic review-only records give both revisions identical, nonempty
        // inventory and history states; no real user profile or backend access.
        await context.route('https://backend.allneeds.app/api/me', route => route.fulfill({ json: { status: 'ok', signedIn: false } }));
        await context.route('https://backend.allneeds.app/api/strategies/feed**', route => route.fulfill({ json: { status: 'ok', strategies: [
          { id: 1, title: 'Take a quiet walk', body: 'Spend a few minutes walking somewhere familiar.', needIds: ['rest'], visibility: 'public', contributor: { name: 'Example' } },
          { id: 2, title: 'Make time to talk', body: 'Set aside time for an unhurried conversation.', needIds: ['connection'], visibility: 'public', contributor: { name: 'Example' } },
        ] } }));
        await context.addInitScript(() => {
          if (localStorage.getItem('material-review-seeded')) return;
          const now = new Date();
          const date = offset => { const d = new Date(now); d.setDate(d.getDate()+offset); d.setHours(12,0,0,0); return d.toISOString(); };
          const entries = [-6,-4,-2,-1,0].map((offset,i) => ({ id: 'review-'+i, dateISO: date(offset), emotion:'Relieved', intensity:6, feelings:[{feeling:'Relieved',intensity:6}], needs:['rest'], tags:[], sensations:[], strategies:[], source:'journal', notes:'Example reflection for visual testing.', mood:{kind:'rated',value:[-2,1,-1,3,2][i],arousal:[3,1,4,0,-2][i]} }));
          localStorage.setItem('allneeds.v2.journal',JSON.stringify({schemaVersion:1,savedAt:now.toISOString(),data:{entries}}));
          localStorage.setItem('allneeds.v2.inventory',JSON.stringify({schemaVersion:1,savedAt:now.toISOString(),data:{items:[{id:'review-card',title:'Take a quiet walk',description:'Spend a few minutes walking somewhere familiar.',need:'Rest',needSlug:'rest',needSlugs:['rest'],tags:['rest'],personal:true,sourceNeedPage:'rest',strategySlug:'',createdAt:now.toISOString(),visibility:'private'}]}}));
          localStorage.setItem('material-review-seeded','yes');
        });
        const page = await context.newPage();
        const go = async route => {
          await page.goto(new URL(route, url).href);
          await page.locator('html[data-app-state="ready"]').waitFor();
          const main = page.locator('main');
          await main.getByRole('heading', { level: 1 }).first().waitFor({ state: 'visible' });
          await page.getByText('Loading page…', { exact: true }).waitFor({state:'hidden'});
          await page.getByLabel('Primary navigation magnets').and(page.locator('[data-ready="true"]')).waitFor({ state: 'visible' });
          await page.evaluate(() => document.fonts.ready);
          if (route === '/inventory/journal') await page.getByTestId('history-chart').waitFor({state:'visible'});
          if (route === '/feed') await main.getByRole('heading', {name:'Take a quiet walk',exact:true}).waitFor({state:'visible'});
          if (route === '/needs/connection' || route === '/needs/safety') await main.locator('[data-strategy-deck] [data-position="active"]').waitFor({state:'visible'});
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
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
          if (route === '/inventory') {
            await page.getByRole('tab', {name:/Strategies/}).click();
            await page.getByRole('heading', {name:'Take a quiet walk',exact:true}).waitFor({state:'visible'});
            await page.screenshot({path:join(folder,'inventory-saved-cards.png'),animations:'disabled'});
          }
          if (route === '/needs/connection' || route === '/needs/safety') {
            await page.locator('[data-strategy-deck]').scrollIntoViewIfNeeded();
            await page.screenshot({path:join(folder,name+'-deck.png'),animations:'disabled'});
          }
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
