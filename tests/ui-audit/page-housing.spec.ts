import {readFileSync} from 'node:fs';
import type {Locator,Page} from '@playwright/test';
import {expect,test} from '../e2e/fixtures';
import {pageAppearance,pageKeys,pageMaterials,pageKeyForPath,housingKey,displayKey,tuningKey,type PageKey} from '../../src/features/customizer/pageAppearance';
import {appearanceColors} from '../../src/features/customizer/appearanceOptions';
import {themePresets} from '../../src/features/customizer/themePresets';
type Target={route:string;pageKey:PageKey;label:string;owner:string;role:string};
type Contract={id:string;settings:string[];presets:string[];widths:number[];variants:string[];targets:Target[]};
const contract=(JSON.parse(readFileSync('docs/canonical-ui-setting-matrix.json','utf8')) as {contracts:Contract[]}).contracts.find(c=>c.id==='per-page-material-and-housing')!;
if(!contract)throw new Error('Page housing contract missing');
if(JSON.stringify(contract.targets.map(t=>t.pageKey).sort())!==JSON.stringify([...pageKeys].sort()))throw new Error('Page registry and material contract differ');
if(JSON.stringify(contract.settings.sort())!==JSON.stringify([...new Set(pageKeys.flatMap(key=>['appearance:'+key,'appearance:'+housingKey(key),'appearance:'+displayKey(key),'appearance:'+tuningKey(key)]))].sort()))throw new Error('Page setting IDs differ from registry');
for(const target of contract.targets)if(target.route!==pageAppearance[target.pageKey].path||target.label!==pageAppearance[target.pageKey].label)throw new Error('Stale page material target '+target.pageKey);
const materialChoices=contract.variants.filter(v=>v in pageMaterials);
const colors=contract.variants.filter(v=>/^#[0-9a-f]{6}$/i.test(v));
if(materialChoices.length!==Object.keys(pageMaterials).length||colors.length<2)throw new Error('Incomplete page material variants');
const widths=process.env.ALLNEEDS_UI_AUDIT_WIDTH?contract.widths.filter(w=>w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)):contract.widths;
if(!widths.length)throw new Error('Unknown audit width');
async function ready(page:Page,route:string){
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
 await expect(page.getByLabel('Primary navigation magnets')).toHaveAttribute('data-ready','true');
}
async function resolveRoute(page:Page,target:Target){
 if(target.route==='*')return '/__ui-audit-not-found__';
 if(!target.route.endsWith('/:slug'))return target.route;
 const catalog=target.route.slice(0,-6);
 await ready(page,catalog);
 const href=await page.locator('main a[data-magnet-id]').evaluateAll((nodes,prefix)=>nodes.map(node=>node.getAttribute('href')).find(href=>href?.startsWith(prefix+'/')),catalog);
 if(!href)throw new Error('No real catalog record: '+catalog);
 return href;
}
function frame(page:Page){return page.locator('main [data-ui-owner="PageFrame"]').last();}
async function editor(page:Page){
 await page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true}).click();
 const panel=page.getByRole('dialog',{name:'Customizer'});
 await expect(panel).toBeVisible();
 return panel;
}
async function paint(frame:Locator){
 return frame.evaluate(el=>{
   const css=getComputedStyle(el);
   const probe=document.createElement('span');probe.hidden=true;el.append(probe);
   const color=(name:string)=>{probe.style.setProperty('color','var('+name+')','important');return getComputedStyle(probe).color;};
   const boardStock=()=>{probe.style.setProperty('background','var(--board-background)','important');const stock=getComputedStyle(probe);return {color:stock.backgroundColor,image:stock.backgroundImage};};
   try{return {material:el.getAttribute('data-page-material'),structured:el.getAttribute('data-device-structured')==='true',housing:css.getPropertyValue('--page-housing-pigment').trim(),bg:css.backgroundColor,image:css.backgroundImage,ink:css.color,border:css.borderBottomWidth,
     paper:color('--surface-raised'),paperInk:color('--material-paper-ink'),board:boardStock(),boardInk:color('--board-foreground'),deviceInk:color('--device-display-ink'),textInk:color('--text')};}
   finally{probe.remove();}
 });
}
const rgb=(hex:string)=>'rgb('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')+')';
for(const preset of contract.presets)for(const width of widths)for(const target of contract.targets)test('page material and housing propagation / '+target.pageKey+' / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(180000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 const route=await resolveRoute(page,target);
 expect(pageKeyForPath(route)).toBe(target.pageKey);
 const other=target.pageKey==='pageNeeds'?'/feelings':'/needs';
 await ready(page,other);
 const panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 await panel.getByRole('button',{name:'Close customizer'}).click();
 const baselineOther=await paint(frame(page));
 await ready(page,route);
 await expect(page.locator('main')).toHaveAttribute('data-page-key',target.pageKey);
 const recipe=themePresets.find(p=>p.name===preset)!;
 await expect(frame(page)).toHaveAttribute('data-page-material',recipe.options[target.pageKey]);
 const evidence:unknown[]=[];
 try{
 for(const material of materialChoices){
   await editor(page);
   const local=panel.getByRole('region',{name:target.label+' settings'});
   const selector=local.getByLabel(target.label+' material',{exact:true});
   await selector.selectOption(material);
   await panel.getByRole('button',{name:'Close customizer'}).click();
   await expect(frame(page)).toHaveAttribute('data-page-material',material);
   await ready(page,route);
   await expect(frame(page)).toHaveAttribute('data-page-material',material);
   const sample=await paint(frame(page));
   evidence.push({route,material,sample});
   if(material==='paper'){expect(sample.bg).toBe(sample.paper);expect(sample.ink).toBe(sample.paperInk);}
   if(material==='board'){expect(sample.bg).toBe(sample.board.color);expect(sample.image).toBe(sample.board.image);expect(sample.ink).toBe(sample.boardInk);}
   if(material==='canvas'){expect(sample.bg).toBe('rgba(0, 0, 0, 0)');expect(sample.ink).toBe(sample.textInk);}
   if(material==='device'){expect(sample.image).not.toBe('none');expect(sample.ink).toBe(sample.deviceInk);}
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
 }
 // Change actual housing color in the real editor; verify persistence and paint
 // rather than merely the custom property's assigned value.
 let previousPaint:{bg:string;image:string}|undefined;
 for(const hex of colors){
   await editor(page);
   const local=panel.getByRole('region',{name:target.label+' settings'});
   await local.getByLabel(target.label+' material',{exact:true}).selectOption('device');
   await local.getByLabel(appearanceColors[housingKey(target.pageKey)][0]+' source',{exact:true}).selectOption('custom');
   const hexField=local.getByLabel(appearanceColors[housingKey(target.pageKey)][0]+' hex',{exact:true});
   await hexField.fill(hex);await hexField.press('Enter');
   // Verify the accepted edit is rendered and committed before reload.
   await expect(frame(page)).toHaveCSS('--page-housing-pigment',hex);
   await expect.poll(()=>page.evaluate(key=>JSON.parse(localStorage.getItem('nvcApp.theme')??'{}').options?.[key],housingKey(target.pageKey))).toBe(hex);
   await panel.getByRole('button',{name:'Close customizer'}).click();
   await ready(page,route);
   await expect(frame(page)).toHaveAttribute('data-page-material','device');
   await expect(frame(page)).toHaveCSS('--page-housing-pigment',hex);
   const sample=await paint(frame(page));
   evidence.push({route,material:'device',hex,sample});
   if(sample.structured){expect(sample.bg).toBe(rgb(hex));expect(sample.image).not.toBe('none');}
   else expect(sample.image).toContain(rgb(hex));
   const actualPaint={bg:sample.bg,image:sample.image};
   if(previousPaint!==undefined)expect(actualPaint).not.toEqual(previousPaint);
   previousPaint=actualPaint;
 }
 await ready(page,other);
 const actualOther=await paint(frame(page));
 evidence.push({other,baselineOther,actualOther});
 expect(actualOther).toEqual(baselineOther);
 }finally{await info.attach('page-material-housing-propagation',{body:JSON.stringify({preset,width,target,evidence},null,2),contentType:'application/json'});}
});
