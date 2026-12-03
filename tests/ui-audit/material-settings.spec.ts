import {readFileSync} from 'node:fs';
import type {Locator,Page} from '@playwright/test';
import {expect,test,expectAppearanceCommit,openCheckInClues} from '../e2e/fixtures';
import type { AppearanceKey } from '../../src/features/customizer/appearanceOptions';

type Target={route:string;owner:string;role:string;selector:string;property:string;token:string;pseudo?:string;open?:{button:string};checkin?:boolean;observationNotes?:boolean;bodySheet?:boolean};
type Contract={id:string;presets:string[];widths:number[];variants:(string|number)[];targets:Target[];editor:{key:string;group:string;subgroup:string|null;label:string;kind:'range'|'choice'|'color'};setup?:{group:string;label:string;choice:string}};
const contracts=(JSON.parse(readFileSync('docs/canonical-ui-setting-matrix.json','utf8')) as {contracts:Contract[]}).contracts.filter(c=>c.id.startsWith('material-setting-'));
if(!contracts.length)throw Error('Missing material setting contracts');
async function ready(page:Page,route:string){
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
 await expect(page.getByLabel('Primary navigation magnets')).toHaveAttribute('data-ready','true');
}
async function editor(page:Page){
 // This contract measures setting propagation, not moving-magnet pointer targeting.
 const trigger=page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true});
 await expect(trigger).toBeVisible();await trigger.focus();await expect(trigger).toBeFocused();await trigger.press('Enter');
 const panel=page.getByRole('dialog',{name:'Customizer'});
 await expect(panel).toBeVisible();
 const summary=panel.locator('summary:text-is("Advanced")');
 if(await summary.evaluate(el=>!el.parentElement?.hasAttribute('open')))await summary.click();
 return panel;
}
async function choice(panel:Locator,label:string,value:string){
 await panel.getByRole('group',{name:label,exact:true}).getByRole('radio',{name:value,exact:true}).check();
}
async function set(page:Page,panel:Locator,c:Contract,value:string|number){
 const {group,subgroup,label,kind}=c.editor;
 await panel.getByLabel('Edit appearance', { exact: true }).selectOption(group);
 if(subgroup)await panel.getByRole('group',{name:group==='Magnets'?'Artwork for':'Lettering for',exact:true}).getByRole('radio',{name:subgroup,exact:true}).check();
 if(kind==='range'){
   const range=panel.getByRole('slider',{name:label,exact:true});
   await range.fill(String(value));await expect(range).toHaveValue(String(value));
   await expectAppearanceCommit(page,c.editor.key as AppearanceKey,value);
 }else if(kind==='choice')await choice(panel,label,String(value));
 else{
   await panel.getByLabel(label+' source',{exact:true}).selectOption('custom');
   const hex=panel.getByLabel(label+' hex',{exact:true});await hex.fill(String(value));await hex.press('Enter');
   await expect(hex).toHaveValue(String(value));
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
}
async function sample(page:Page,target:Target,value:string|number){
 if(target.checkin)await openCheckInClues(page);
 if(target.bodySheet)await page.getByRole('button',{name:/^Body clues/}).click();
 if(target.observationNotes){
   await page.getByRole('textbox',{name:'What did you notice?'}).fill('My partner is confusing and sometimes just won’t talk to me.');
   await page.getByRole('button',{name:/^Notes/}).click();
   await expect(page.getByRole('complementary',{name:'Observation text notes'})).toContainText('“sometimes”');
 }
 if(target.open)await page.getByRole('button',{name:target.open.button,exact:true}).click();
 const item=page.locator(target.selector).first();
 if(target.role==='switchTrack'){
   const input=item.locator('xpath=ancestor::label[1]').getByRole('switch');
   await expect(item).toBeVisible();
   if(await input.isChecked())await item.click();
   await expect(input).not.toBeChecked();
   const read=()=>item.evaluate(el=>{const probe=document.createElement('span');probe.hidden=true;el.append(probe);try{const checked=el.parentElement!.querySelector('input')!.checked;probe.style.backgroundColor='var(--physics-'+(checked?'on':'off')+')';return {actual:getComputedStyle(el).backgroundColor,expected:getComputedStyle(probe).backgroundColor};}finally{probe.remove();}});
   await expect.poll(async()=>{const paint=await read();return paint.actual===paint.expected;}).toBe(true);
   const off=await read();await item.click();await expect(input).toBeChecked();
   await expect.poll(async()=>{const paint=await read();return paint.actual===paint.expected;}).toBe(true);
   const on=await read();
   await item.click();await expect(input).not.toBeChecked();
   return {actual:[off.actual,on.actual],expected:[off.expected,on.expected]};
 }
 if(target.property==='dock'&&value==='Off'){
   await expect(item).toBeHidden();return {actual:'hidden',expected:'hidden'};
 }
 await expect(item).toBeVisible();
 if(target.owner!=='document')await expect(item.locator('xpath=ancestor-or-self::*[@data-ui-owner="'+target.owner+'"][1]')).toHaveAttribute('data-ui-owner',target.owner);
 const read=()=>item.evaluate((el,{target,value})=>{
   const css=getComputedStyle(el,target.pseudo??null),root=document.documentElement;
   const probe=document.createElement('span');probe.hidden=true;
   // Keep the probe in the same inheritance context, outside void/SVG tags.
   (el===root?document.body:el).append(probe);
   function read(property:string,expression:string){probe.style.setProperty(property,expression,'important');return getComputedStyle(probe).getPropertyValue(property);}
   const normalize=(s:string)=>s.replace(/['"\s]/g,'');
   try{
     const {property,token}=target;
     if(property==='background'){
       probe.style.setProperty('background','var('+token+')','important');
       const expected=getComputedStyle(probe);
       return {actual:[css.backgroundColor,css.backgroundImage],expected:[expected.backgroundColor,expected.backgroundImage]};
     }
     if(property==='breadcrumb'){probe.style.borderTopStyle='solid';return {actual:css.borderTopWidth,expected:value==='Inline path'?'0px':read('border-top-width','var(--border-strong)')};}
     if(property==='backdrop-filter')return {actual:css.backdropFilter||css.getPropertyValue('-webkit-backdrop-filter'),expected:'blur('+value+'px)'};
     if(property==='artwork')return {actual:css.position,expected:value==='Symbol beside word'?'static':'absolute'};
     if(property==='shape'){
       return {actual:{border:css.borderTopWidth,padding:css.paddingTop,filter:css.filter},expected:null};
     }
     if(property==='bevel')return {actual:css.boxShadow,expected:read('box-shadow',value===0?'var(--board-edge)':'var(--bevel-raised)')};
     if(property==='dock'){
       const rect=el.getBoundingClientRect();
       return {actual:{visible:true,position:Math.abs(rect.top)<=1?'Top of screen':Math.abs(innerHeight-rect.bottom)<=1?'Bottom of screen':'unanchored'},expected:{visible:true,position:value}};
     }
     let expression='var('+token+')';
     if(token==='--need-art-strength')expression='calc(.9 * var(--need-art-strength))';
     const actual=css.getPropertyValue(property),expected=read(property,expression);
     return {actual:property==='font-family'?normalize(actual):actual,expected:property==='font-family'?normalize(expected):expected};
   }finally{probe.remove();}
 },{target,value});
 await expect.poll(async()=>{const paint=await read();return paint.expected===null||JSON.stringify(paint.actual)===JSON.stringify(paint.expected);},{timeout:10000,message:target.route+' '+target.property+' must equal actual derived material'}).toBe(true);
 return read();
}
for(const c of contracts)for(const preset of c.presets)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('material and artwork setting propagation / '+c.editor.key+' / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(150000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/needs');
 let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 if(c.setup){await panel.getByLabel('Edit appearance', { exact: true }).selectOption(c.setup.group);await choice(panel,c.setup.label,c.setup.choice);}
 const evidence:{target:Target;value:string|number;actual:unknown;expected:unknown}[]=[];
 try{
   for(const value of c.variants){
     await set(page,panel,c,value);
     for(const target of c.targets){
       await ready(page,target.route);
       const paint=await sample(page,target,value);
       evidence.push({target,value,...paint});
       if(paint.expected!==null)expect(paint.actual,target.route+' '+target.property+' '+value).toEqual(paint.expected);
     }
     await ready(page,'/needs');panel=await editor(page);
   }
   for(const target of c.targets){
     const samples=evidence.filter(row=>row.target.route===target.route&&row.target.selector===target.selector);
     expect(samples).toHaveLength(c.variants.length);
     expect(new Set(samples.map(row=>JSON.stringify(row.actual))).size,target.route+' '+target.property+' must visibly change').toBeGreaterThan(1);
   }
   await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('material-setting-propagation',{body:JSON.stringify({setting:c.editor.key,preset,width,evidence},null,2),contentType:'application/json'});}
});
