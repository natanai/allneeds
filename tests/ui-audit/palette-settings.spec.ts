import {readFileSync} from 'node:fs';
import type {Locator,Page} from '@playwright/test';
import {expect,test} from '../e2e/fixtures';
import {themeRoleMetadata} from '../../src/features/customizer/customizerSettings';
type Target={route:string;owner:string;role:string;state:string};
type Contract={id:string;settings:string[];presets:string[];widths:number[];variants:string[];targets:Target[];editor:{key:keyof typeof themeRoleMetadata;label:string}};
const contracts=(JSON.parse(readFileSync('docs/canonical-ui-setting-matrix.json','utf8')) as {contracts:Contract[]}).contracts.filter(c=>c.id.startsWith('palette-linked-'));
if(JSON.stringify(contracts.map(c=>c.editor.key).sort())!==JSON.stringify(Object.keys(themeRoleMetadata).sort()))throw Error('Palette contract is not exhaustive');
async function ready(page:Page,route:string){
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
 await expect(page.getByLabel('Primary navigation magnets')).toHaveAttribute('data-ready','true');
}
async function editor(page:Page){
 // Use the accessible keyboard path; pointer physics has separate regression tests.
 const trigger=page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true});
 await expect(trigger).toBeVisible();await trigger.focus();await expect(trigger).toBeFocused();await trigger.press('Enter');
 const panel=page.getByRole('dialog',{name:'Customizer'});
 await expect(panel).toBeVisible();return panel;
}
async function windows(panel:Locator){
 const summary=panel.locator('summary:text-is("Advanced")');
 if(await summary.evaluate(el=>!el.parentElement?.hasAttribute('open')))await summary.click();
 await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Windows');
}
async function setPalette(panel:Locator,c:Contract,hex:string){
 const input=panel.getByLabel(c.editor.label,{exact:true});
 await input.fill(hex);await expect(input).toHaveValue(hex);await input.press('Enter');await expect(input).toHaveValue(hex);
}
const rgb=(hex:string)=>'rgb('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')+')';
async function capture(page:Page,target:Target,hex:string){
 await ready(page,target.route);
 if(target.state==='customizer')await editor(page);
 if(target.state==='observation-help')await page.getByRole('button',{name:'Observation basics',exact:true}).click();
 const el=page.locator('[data-ui-owner="'+target.owner+'"][data-ui-role="'+target.role+'"]:visible').last();
 await expect(el).toBeVisible();
 const actual=await el.evaluate((node,target)=>{
   const css=getComputedStyle(node);
   const probe=document.createElement('span');probe.hidden=true;node.append(probe);
   try{
     probe.style.color='var(--caption-ink)';
     return {bg:css.backgroundColor,image:css.backgroundImage,ink:css.color,expectedInk:getComputedStyle(probe).color,
       housing:css.getPropertyValue('--page-housing-pigment').trim(),material:node.getAttribute('data-page-material')};
   }finally{probe.remove();}
 },target);
 if(target.owner==='PageFrame'){
   expect(actual.material).toBe('device');
   expect(actual.housing.toUpperCase()).toBe(hex.toUpperCase());
   expect(actual.image).toContain(rgb(hex));
 }else{
   expect(actual.bg).toBe(rgb(hex));
   expect(actual.ink).toBe(actual.expectedInk);
 }
 return actual;
}
for(const c of contracts)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('palette linked material propagation / '+c.editor.key+' / '+width,async({page},info)=>{
 test.setTimeout(150000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 expect(c.editor.label).toBe(themeRoleMetadata[c.editor.key].ariaLabel);
 await ready(page,'/needs');
 let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(c.presets[0]!);
 const local=panel.getByRole('region',{name:'This page'});
 await local.getByLabel('Needs material',{exact:true}).selectOption('device');
 await local.getByLabel('Needs housing color source',{exact:true}).selectOption(c.editor.key);
 await windows(panel);
 await panel.getByLabel('Title bar color source',{exact:true}).selectOption(c.editor.key);
 const evidence:unknown[]=[];
 try{
 for(const hex of c.variants){
   await setPalette(panel,c,hex);
   await panel.getByRole('button',{name:'Close customizer'}).click();
   for(const target of c.targets){
     const paint=await capture(page,target,hex);
     const value=await page.locator('html').evaluate((el,key)=>getComputedStyle(el).getPropertyValue(key).trim(),'--'+c.editor.key);
     expect(value.toUpperCase()).toBe(hex.toUpperCase());
     evidence.push({target,hex,paint});
   }
   await ready(page,'/needs');panel=await editor(page);
 }
 // A fixed custom caption color must remain independent of the same palette
 // edit, while the housing that is still linked must change.
 await windows(panel);
 await panel.getByLabel('Title bar color source',{exact:true}).selectOption('custom');
 const fixed='#665533';
 const field=panel.getByLabel('Title bar color hex',{exact:true});await field.fill(fixed);await field.press('Enter');
 await setPalette(panel,c,c.variants[0]!);
 await panel.getByRole('button',{name:'Close customizer'}).click();
 for(const target of c.targets){
   const hex=target.owner==='PageFrame'?c.variants[0]!:fixed;
   evidence.push({target,hex,fixedCaption:true,paint:await capture(page,target,hex)});
 }
 }finally{await info.attach('palette-linked-material-propagation',{body:JSON.stringify({setting:c.editor.key,width,evidence},null,2),contentType:'application/json'});}
});
