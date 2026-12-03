import {readFileSync} from 'node:fs';
import type {Locator,Page} from '@playwright/test';
import {expect,test} from '../e2e/fixtures';
type Target={route:string;label:string;owner:string;role:string};
type Contract={id:string;presets:string[];widths:number[];variants:(string|number)[];targets:Target[];properties:string[];editor:{key:string;group:string;subgroup:string|null;label:string;kind:'range'|'choice'|'color'}};
const contracts=(JSON.parse(readFileSync('docs/canonical-ui-setting-matrix.json','utf8')) as {contracts:Contract[]}).contracts.filter(c=>c.id.startsWith('board-setting-'));
if(!contracts.length)throw Error('Board setting contracts missing');
async function ready(page:Page,route:string){
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
 await expect(page.getByLabel('Primary navigation magnets')).toHaveAttribute('data-ready','true');
}
async function editor(page:Page){
 await page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true}).click();
 const panel=page.getByRole('dialog',{name:'Customizer'});
 await expect(panel).toBeVisible();
 return panel;
}
async function set(panel:Locator,c:Contract,value:string|number){
 const {group,subgroup,label,kind}=c.editor;
 if(group!=='Corners'){
   const summary=panel.locator('summary:text-is("Advanced")');
   if(await summary.evaluate(el=>!el.parentElement?.hasAttribute('open')))await summary.click();
   await panel.getByLabel('Edit appearance', { exact: true }).selectOption(group);
   if(subgroup)await panel.getByRole('group',{name:'Lettering for',exact:true}).getByRole('radio',{name:subgroup,exact:true}).check();
 }
 if(kind==='range'){
   const range=panel.getByRole('slider',{name:group==='Corners'?/^Corner roundness /:label,exact:group!=='Corners'});
   await range.fill(String(value));await expect(range).toHaveValue(String(value));
 }else if(kind==='choice'){
   await panel.getByRole('group',{name:label,exact:true}).getByRole('radio',{name:String(value),exact:true}).check();
 }else{
   await panel.getByLabel(label+' source',{exact:true}).selectOption('custom');
   const hex=panel.getByLabel(label+' hex',{exact:true});await hex.fill(String(value));await hex.press('Enter');
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
}
async function targetPaint(page:Page,target:Target,key:string){
 const board=page.getByLabel(target.label,{exact:true});
 await expect(board).toHaveAttribute('data-ui-owner','MagnetBoard');
 await expect(board).toHaveAttribute('data-ready','true');
 let item=board;
 if(target.role==='wordMagnet'){
   item=board.locator('a[data-magnet-id]').first();
   await expect(item).toBeVisible();
   if(key==='wordcase')item=item.locator('[data-magnet-label]');
 }else if(target.role==='navigationMagnet'){
   item=board.locator('[data-magnet-id="nav-needs"]');
 }
 await expect(item).toBeVisible();
 return item.evaluate((el,{key})=>{
   const css=getComputedStyle(el);
   const probe=document.createElement('span');probe.hidden=true;el.append(probe);
   function read(property:string,value:string){
     probe.style.setProperty(property,value,'important');
     return getComputedStyle(probe).getPropertyValue(property);
   }
   const normalize=(v:string)=>v.replace(/['"\s]/g,'');
   try{
     switch(key){
     case 'board':{
       probe.style.setProperty('background','var(--board-background)','important');
       const stock=getComputedStyle(probe);
       const expected={backgroundColor:stock.backgroundColor,backgroundImage:stock.backgroundImage,color:read('color','var(--board-foreground)')};
       return {actual:{backgroundColor:css.backgroundColor,backgroundImage:css.backgroundImage,color:css.color},expected};
     }
     case 'sheen':return {actual:css.boxShadow,expected:read('box-shadow','var(--board-edge)')};
     case 'relief':case 'tint':{
       probe.style.setProperty('background','var(--board-background)','important');
       return {actual:css.backgroundImage,expected:getComputedStyle(probe).backgroundImage};
     }
     case 'edges':probe.style.borderBottomStyle='solid';return {actual:css.borderBottomWidth,expected:read('border-bottom-width','var(--board-border-width)')};
     case 'roundness':return {actual:css.borderBottomLeftRadius,expected:read('border-bottom-left-radius','var(--radius-board)')};
     case 'type':case 'navtype':return {actual:normalize(css.fontFamily),expected:normalize(read('font-family',key==='type'?'var(--font-magnet)':'var(--font-nav-magnet)'))};
     case 'wordcase':return {actual:css.textTransform,expected:document.documentElement.getAttribute('data-theme-wordcase')==='lower'?'lowercase':'none'};
     case 'navcase':return {actual:css.textTransform,expected:read('text-transform','var(--nav-magnet-case)')};
     case 'weight':case 'navweight':return {actual:css.fontWeight,expected:read('font-weight',key==='weight'?'var(--word-weight)':'var(--nav-magnet-weight)')};
     case 'track':return {actual:css.letterSpacing,expected:read('letter-spacing',innerWidth<=640?'min(.065em,var(--nav-magnet-spacing))':'var(--nav-magnet-spacing)')};
     default:throw Error('Unimplemented setting '+key);
     }
   }finally{probe.remove();}
 },{key});
}
for(const c of contracts)for(const preset of c.presets)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('board and magnet setting propagation / '+c.editor.key+' / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(120000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/needs');
 const panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 const evidence:{target:Target;value:string|number;actual:unknown;expected:unknown}[]=[];
 try{
   for(const value of c.variants){
     await set(panel,c,value);
     for(const target of c.targets){
       await ready(page,target.route);
       const paint=await targetPaint(page,target,c.editor.key);
       evidence.push({target,value,...paint});
       expect(paint.actual,target.route+' '+target.label+' '+value).toEqual(paint.expected);
     }
     await ready(page,'/needs');await editor(page);
   }
   for(const target of c.targets){
     const samples=evidence.filter(row=>row.target.route===target.route&&row.target.label===target.label);
     expect(samples).toHaveLength(c.variants.length);
     expect(new Set(samples.map(row=>JSON.stringify(row.actual))).size,target.route+' '+target.label+' must visibly change').toBeGreaterThan(1);
   }
   await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('board-setting-propagation',{body:JSON.stringify({setting:c.editor.key,preset,width,evidence},null,2),contentType:'application/json'});}
});
