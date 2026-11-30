import {readFileSync} from 'node:fs';
import type {Locator,Page} from '@playwright/test';
import {expect,test} from '../e2e/fixtures';
type Target={route:string;state:'home'|'preview'|'checkin';owner:string;role:string;selector:string;property:string;token:string;count:number};
type Contract={id:string;presets:string[];widths:number[];variants:string[];derivedChannels:string[];targets:Target[];directPigment:boolean;editor:{key:string;group:string;subgroup:string|null;label:string}};
const contracts=(JSON.parse(readFileSync('docs/canonical-ui-setting-matrix.json','utf8')) as {contracts:Contract[]}).contracts.filter(c=>c.id.startsWith('shortcut-setting-'));
if(contracts.length!==9)throw Error('Expected nine independent shortcut pigment contracts');
const tones=['observations','feelings','needs'];
async function ready(page:Page,route:string){
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
 await expect(page.getByLabel('Primary navigation magnets')).toHaveAttribute('data-ready','true');
}
async function editor(page:Page){
 const trigger=page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true});
 await expect(trigger).toBeVisible();await trigger.focus();await expect(trigger).toBeFocused();await trigger.press('Enter');
 const panel=page.getByRole('dialog',{name:'Customizer'});
 await expect(panel).toBeVisible();
 const advanced=panel.locator('summary:text-is("Advanced")');
 if(await advanced.evaluate(el=>!el.parentElement?.hasAttribute('open')))await advanced.click();
 return panel;
}
async function setColor(panel:Locator,c:Contract,hex:string){
 await panel.getByRole('radio',{name:c.editor.group,exact:true}).check();
 if(c.editor.subgroup)await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:c.editor.subgroup,exact:true}).check();
 await panel.getByLabel(c.editor.label+' source',{exact:true}).selectOption('custom');
 const input=panel.getByLabel(c.editor.label+' hex',{exact:true});
 await input.fill(hex);await expect(input).toHaveValue(hex);
 await input.press('Enter');await expect(input).toHaveValue(hex);
}
async function capture(scope:Locator,target:Target,hex:string,direct:boolean){
 const items=scope.locator(target.selector);
 await expect(items).toHaveCount(target.count);
 const values=[];
 for(const item of await items.all()){
   await expect(item).toBeVisible();
   await expect(item.locator('xpath=ancestor-or-self::*[@data-ui-owner="'+target.owner+'"][1]')).toHaveAttribute('data-ui-owner',target.owner);
   const result=await item.evaluate((el,t)=>{
     const root=document.documentElement;
     const raw=getComputedStyle(root).getPropertyValue(t.token).trim();
     const probe=document.createElement('span');probe.hidden=true;document.body.append(probe);
     try{
       probe.style.setProperty(t.property,'var('+t.token+')','important');
       return {raw,actual:getComputedStyle(el).getPropertyValue(t.property),expected:getComputedStyle(probe).getPropertyValue(t.property)};
     }finally{probe.remove();}
   },target);
   expect(result.raw,target.token).not.toBe('');
   if(direct)expect(result.raw.toUpperCase(),target.token).toBe(hex.toUpperCase());
   expect(result.actual,target.state+' '+target.selector+' '+target.property).toBe(result.expected);
   values.push(result);
 }
 return values;
}
async function homeFaces(scope:Locator){
 const results:Record<string,string>={};
 for(const tone of tones){
   const face=scope.locator('[data-ui-owner="DeviceFace"][data-device-tone="'+tone+'"]');
   await expect(face).toHaveCount(1);await expect(face).toBeVisible();
   results[tone]=await face.evaluate(el=>getComputedStyle(el).backgroundColor);
 }
 return results;
}
async function checkin(page:Page){
 await ready(page,'/alexithymia-support');
 const body=page.getByRole('button',{name:/^Body clues/});
 if(!await body.isVisible()){
   const entry=page.getByRole('button',{name:/^(?:Start check-in|Continue previous check-in)$/});
   if(await entry.isVisible())await entry.click();
   const skip=page.getByRole('button',{name:'Skip',exact:true});
   if(await skip.isVisible())await skip.click();
 }
 await expect(body).toBeVisible();
 await expect(page.getByRole('button',{name:/^Overall feeling/})).toBeVisible();
 return page.locator('main');
}
for(const c of contracts)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('shortcut color propagation / '+c.editor.key+' / '+width,async({page},info)=>{
 test.setTimeout(150000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/');
 let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(c.presets[0]!);
 const evidence:{target:Target;hex:string;values:Awaited<ReturnType<typeof capture>>}[]=[];
 const housing:Record<string,string>[]=[];
 try{
   for(const hex of c.variants){
     await setColor(panel,c,hex);
     await panel.getByRole('radio',{name:'Doorways',exact:true}).check();
     const preview=panel.locator('[data-ui-owner="ShortcutSample"]');
     await expect(preview).toHaveCount(3);
     // Preview and live device use the same actual renderer; verify every
     // affected occurrence rather than just a representative swatch.
     for(const target of c.targets.filter(t=>t.state==='preview'))evidence.push({target,hex,values:await capture(panel,target,hex,c.directPigment)});
     await panel.getByRole('button',{name:'Close customizer'}).click();
     await ready(page,'/');
     await expect(page.locator('html')).toHaveAttribute('data-theme-doorcomposition','modular');
     const home=page.locator('main');
     for(const target of c.targets.filter(t=>t.state==='home'))evidence.push({target,hex,values:await capture(home,target,hex,c.directPigment)});
     housing.push(await homeFaces(home));
     if(c.targets.some(t=>t.state==='checkin')){
       const stage=await checkin(page);
       for(const target of c.targets.filter(t=>t.state==='checkin'))evidence.push({target,hex,values:await capture(stage,target,hex,c.directPigment)});
     }
     await ready(page,'/');panel=await editor(page);
   }
   for(const target of c.targets){
     const samples=evidence.filter(e=>e.target===target);
     expect(samples).toHaveLength(c.variants.length);
     for(let i=0;i<target.count;i++)expect(new Set(samples.map(s=>s.values[i].actual)).size,target.state+' '+target.selector+' visible delta').toBeGreaterThan(1);
   }
   for(const tone of tones){
     const changed= c.editor.key==='door'+({observations:'observation',feelings:'feeling',needs:'need'} as const)[tone as 'observations'|'feelings'|'needs'];
     expect(new Set(housing.map(h=>h[tone])).size,tone+' housing independence').toBe(changed?2:1);
   }
   await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('shortcut-color-propagation',{body:JSON.stringify({setting:c.editor.key,width,evidence,housing},null,2),contentType:'application/json'});}
});
