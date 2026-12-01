import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { test, expect } from '../e2e/fixtures';
import type { Page } from '@playwright/test';
import { pageAppearance, pageKeyForPath, pageMaterials } from '../../src/features/customizer/pageAppearance';
import { themePresets } from '../../src/features/customizer/themePresets';

const source=ts.createSourceFile('App.tsx',readFileSync('src/app/App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const routes=new Set<string>();
const dynamic=new Set<string>();
function visit(node:ts.Node) {
  if((ts.isJsxOpeningElement(node)||ts.isJsxSelfClosingElement(node))&&node.tagName.getText(source)==='Route') {
    for(const attr of node.attributes.properties) {
      if(!ts.isJsxAttribute(attr)) continue;
      if(attr.name.getText(source)==='index') routes.add('/');
      if(attr.name.getText(source)!=='path'||!attr.initializer||!ts.isStringLiteral(attr.initializer)) continue;
      const path=attr.initializer.text;
      if(path==='*') routes.add('/__ui-audit-not-found__');
      else if(path.endsWith('/:slug')) dynamic.add('/'+path.replace(/\/:slug$/,''));
      else routes.add('/'+path);
    }
  }
  ts.forEachChild(node,visit);
}
visit(source);
const presets=['Default','Classic','Refrigerator','Pixel Art','Matrix','Blueprint','Win95'];
const selected=process.env.ALLNEEDS_UI_AUDIT_PRESET ? presets.filter(p=>p===process.env.ALLNEEDS_UI_AUDIT_PRESET):presets;
if (!selected.length) throw new Error('Unknown UI audit preset: '+process.env.ALLNEEDS_UI_AUDIT_PRESET);
const sizes=[{width:390,height:844},{width:1280,height:900}];
async function flush(page:Page) {
  await page.evaluate(async()=>{
    const trace=(window as Window&{__flushUiAudit?:()=>Promise<void>}).__flushUiAudit;
    if(!trace) throw new Error('UI audit capture is not enabled.');
    await trace();
  });
}
async function visitRoute(page:Page,route:string) {
  await page.goto(route);
  // Instrumented full-catalog jobs may contend for CPU; still require actual readiness.
  await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
  await expect(page.locator('main')).toBeVisible();
  await expect(page.getByLabel('Primary navigation magnets').and(page.locator('[data-ready="true"]'))).toBeVisible();
  await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
  await expect(page.locator('#app-boot')).toBeHidden();
  await page.evaluate(async()=>{await document.fonts.ready;});
  await flush(page);
}

for(const preset of selected) for(const viewport of sizes) {
  test('route inventory / '+preset+' / '+viewport.width,async({page},info)=>{
    test.skip(process.env.ALLNEEDS_UI_AUDIT!=='1','Only run against the instrumented audit build.');
    await page.setViewportSize(viewport);
    await visitRoute(page,'/');
    // Every audit capture is tied to actual source, not just matching class names.
    await expect(page.locator('main [data-ui-source]').first()).toBeAttached();
    const nav=page.getByLabel('Primary navigation magnets');
    await nav.getByRole('button',{name:'Customizer',exact:true}).click();
    const panel=page.getByRole('dialog',{name:'Customizer'});
    await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
    await flush(page);
    await panel.getByRole('button',{name:'Close customizer'}).click();
    const visited=new Set<string>();
    const templateRoutes=new Map<string,string>();
    const recipe=themePresets.find(candidate=>candidate.name===preset)!;
    const expectedPreset = async () => expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('nvcApp.theme') ?? '{}').preset ?? 'Default')).toBe(preset);
    await expectedPreset();
    const capture = async (route:string) => {
      await visitRoute(page,route); await expectedPreset(); visited.add(route);
      const key=pageKeyForPath(route);
      await expect(page.locator('main')).toHaveAttribute('data-page-key',key);
      await expect(page.locator('main')).toHaveAttribute('data-page-surface',pageAppearance[key].composition);
      await expect(page.locator('main [data-ui-owner="PageFrame"]').last()).toHaveAttribute('data-page-material',recipe.options[key]);
      if(!templateRoutes.has(key))templateRoutes.set(key,route);
    };
    for(const route of routes) {
      await test.step(route,async()=>{await capture(route);
        if (['/','/observations','/feelings','/needs','/inventory','/inventory/journal','/alexithymia-support'].includes(route)) await page.screenshot({path:info.outputPath((route==='/'?'home':route.slice(1).replaceAll('/','-'))+'.png')});});
    }
    for(const catalog of dynamic) {
      await visitRoute(page,catalog);
      const detailPaths=await page.locator('main a[data-magnet-id]').evaluateAll((links,prefix)=>[...new Set(links.map(a=>a.getAttribute('href')).filter((href):href is string=>!!href&&href.startsWith(prefix+'/')))],catalog);
      expect(detailPaths.length,catalog+' must expose actual catalog records').toBeGreaterThan(0);
      // By default every catalog record is visited in every recipe and width.
      // The smoke mode is explicitly labeled and is not a full coverage run.
      for(const path of process.env.ALLNEEDS_UI_AUDIT_SMOKE==='1'?detailPaths.slice(0,2):detailPaths) {
        await test.step(path,async()=>{await capture(path);});
      }
      const missing=catalog+'/__ui-audit-missing__';
      await capture(missing);
    }
    // Exercise the actual contextual editor for every template and material.
    // Restore the original recipe between pages; no synthetic CSS injection.
    for(const route of templateRoutes.values()) {
      const key=pageKeyForPath(route);
      await test.step('material choices / '+key,async()=>{
        await visitRoute(page,route);
        await nav.getByRole('button',{name:'Customizer',exact:true}).click();
        const local=panel.getByRole('region',{name:'This page'});
        const selector=local.getByLabel(pageAppearance[key].label+' material',{exact:true});
        await expect(selector).toHaveValue(recipe.options[key]);
        for(const material of Object.keys(pageMaterials)) {
          await selector.selectOption(material);
          await expect(page.locator('main [data-ui-owner="PageFrame"]').last()).toHaveAttribute('data-page-material',material);
          await panel.getByRole('button',{name:'Close customizer'}).click();
          await flush(page);
          if(key==='pageCheckIn')await page.screenshot({path:info.outputPath('check-in-'+material+'.png')});
          await nav.getByRole('button',{name:'Customizer',exact:true}).click();
        }
        await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
        await panel.getByRole('button',{name:'Close customizer'}).click();
        await expectedPreset();
      });
    }
    // Capture the actual active Check-in stages, not only the route's landing card.
    await test.step('active check-in material states',async()=>{
      await visitRoute(page,'/alexithymia-support');
      await page.getByRole('button',{name:'Start check-in',exact:true}).click();
      const frame=page.locator('article[data-page-immersive="true"]');
      const launcher=viewport.width<=640 ? page.getByRole('button',{name:'Customize this page'}) : nav.getByRole('button',{name:'Customizer',exact:true});
      const observation=page.getByRole('textbox',{name:'What happened?',exact:true});
      await observation.fill('Synthetic audit observation.');
      for(const stage of [1,2]){
        if(stage===2)await page.getByRole('button',{name:'Continue',exact:true}).click();
        await expect(frame).toHaveAttribute('data-workflow-stage',String(stage));
        for(const material of Object.keys(pageMaterials)){
          await launcher.click();
          await panel.getByRole('region',{name:'This page'}).getByLabel('Check-in material',{exact:true}).selectOption(material);
          await panel.getByRole('button',{name:'Close customizer'}).click();
          await expect(frame).toHaveAttribute('data-page-material',material);
          await expect(frame).toHaveAttribute('data-workflow-stage',String(stage));
          if(stage===1)await expect(observation).toHaveValue('Synthetic audit observation.');
          await flush(page);
          await page.screenshot({path:info.outputPath('check-in-stage-'+stage+'-'+material+'.png')});
        }
      }
    });
    await info.attach('route-coverage',{body:JSON.stringify({preset,viewport,smoke:process.env.ALLNEEDS_UI_AUDIT_SMOKE==='1',routes:[...visited]},null,2),contentType:'application/json'});
  });
}
