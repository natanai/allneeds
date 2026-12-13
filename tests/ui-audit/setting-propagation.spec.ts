import type { Locator,Page } from '@playwright/test';
import { openInventoryOptions, expect,test,routeReviewedSharedStrategies,seedReviewedSharedFeed ,openCheckInClues} from '../e2e/fixtures';
import { readFileSync } from 'node:fs';
type ContractTarget={route:string;owner:string;role:string;label?:string;state?:string;controlType?:'searchbox'|'textbox'};
type Contract={id:string;presets:string[];widths:number[];variants:unknown[];targets:ContractTarget[]};
const contracts=(JSON.parse(readFileSync('docs/canonical-ui-setting-matrix.json','utf8')) as {contracts:Contract[]}).contracts;
function getContract(id:string){const contract=contracts.find(c=>c.id===id);if(!contract)throw new Error('Missing setting contract '+id);return contract;}
const fieldContract=getContract('field-pigment');
const headingContract=getContract('page-heading-lettering');

async function ready(page:Page,route:string){
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 await expect(page.getByLabel('Primary navigation magnets')).toHaveAttribute('data-ready','true');
 await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
}
async function editor(page:Page){
 await page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Customizer',exact:true}).click();
 const panel=page.getByRole('dialog',{name:'Customizer'});
 await expect(panel).toBeVisible();
 return panel;
}
async function advanced(panel:Locator,target:string){
 const summary=panel.locator('summary:text-is("Advanced")');
 if(await summary.evaluate(el=>!el.parentElement?.hasAttribute('open')))await summary.click();
 await panel.getByLabel('Edit appearance', { exact: true }).selectOption(target);
}
async function setField(panel:Locator,hexValue:string){
 await advanced(panel,'Windows');
 await panel.getByLabel('Field color source',{exact:true}).selectOption('custom');
 const hex=panel.getByLabel('Field color hex',{exact:true});
 await hex.fill(hexValue);
 await hex.press('Enter');
 await expect(hex).toHaveValue(hexValue);
}
async function captureField(field:Locator){
 await expect(field).toBeVisible();
 return field.evaluate(el=>{
   const css=getComputedStyle(el);
   const icon=el.parentElement?.querySelector(':scope > svg');
   const rich=el.getAttribute('data-ui-owner')==='EditableText';
   const stock=rich?getComputedStyle(el.parentElement!).backgroundColor:css.backgroundColor;
   const placeholder=rich?el.parentElement?.querySelector('[data-ui-owner="WritingPlaceholder"]'):null;
   const probe=document.createElement('span');probe.hidden=true;el.parentElement!.append(probe);
   const resolve=(key:string)=>{probe.style.setProperty('color','var('+key+')','important');return getComputedStyle(probe).color;};
   try{
     return {owner:el.getAttribute('data-ui-owner'),role:el.getAttribute('data-ui-role'),background:stock,ink:css.color,icon:icon?getComputedStyle(icon).stroke:null,font:css.fontFamily,selection:css.outlineStyle,
       surfaces:document.documentElement.getAttribute('data-theme-surfaces'),
       paperStock:resolve('--surface-raised'),paperInk:resolve('--material-paper-ink'),paperSecondary:resolve('--material-paper-secondary'),
       contextInk:resolve('--text'),contextSecondary:resolve('--secondary'),fieldInk:resolve('--field-ink'),fieldPlaceholder:resolve('--field-placeholder'),
       placeholder:rich?(placeholder?getComputedStyle(placeholder).color:null):el instanceof HTMLTextAreaElement?getComputedStyle(el,'::placeholder').color:null};
   }finally{probe.remove();}
 });
}
const rgb=(hex:string)=>'rgb('+[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)).join(', ')+')';
for(const width of fieldContract.widths)for(const preset of fieldContract.presets)test('field color propagates to real fields and their search glyphs / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(120000);
 page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/needs');
 const panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 await panel.getByRole('button',{name:'Close customizer'}).click();
 const evidence:{setting:string;value:string;route:string;paint:Awaited<ReturnType<typeof captureField>>}[]=[];
 const failures:string[]=[];
 try{
 for(const hex of fieldContract.variants as string[]){
   await ready(page,'/needs');
   await editor(page);
   await setField(panel,hex);
   await panel.getByRole('button',{name:'Close customizer'}).click();
   for(const target of fieldContract.targets){
     const route=target.route;
     await ready(page,route);
     let field:Locator;
     if(target.state==='strategies'){
       await openInventoryOptions(page);
       await page.getByRole('radio',{name:'All strategies',exact:true}).click();
     }
     field=page.getByRole(target.controlType!,{name:target.label,exact:true});
     if(target.state==='stage-one-resumed'){
       // The second color revisits the existing synthetic stage-one draft.
       // Resume instead of clearing data or expecting a first-visit button.
       field=page.getByRole('textbox',{name:'What happened?',exact:true});
       if(!await field.isVisible()){
         const entry=page.getByRole('button',{name:/^(?:Start check-in|Continue previous check-in)$/});
         await expect(entry).toBeVisible();
         await entry.click();
       }
       await expect(page.locator('article[data-workflow-stage]')).toHaveAttribute('data-workflow-stage','1');
     }
     await expect(page.locator('html')).toHaveCSS('--field-color',hex);
     const paint=await captureField(field);
     evidence.push({setting:'field',value:hex,route,paint});
     const writing=target.controlType==='textbox';
     const paper=writing&&paint.surfaces!=='panels';
     const sheet=paper&&paint.owner==='EditableText';
     const expectedBackground=sheet?paint.paperStock:paper?'rgba(0, 0, 0, 0)':rgb(hex);
     const expectedInk=sheet?paint.paperInk:paper?paint.contextInk:paint.fieldInk;
     const expectedPlaceholder=sheet?paint.paperSecondary:paper?paint.contextSecondary:paint.fieldPlaceholder;
     if(paint.background!==expectedBackground)failures.push(route+' '+hex+' expected background '+expectedBackground+' got '+paint.background);
     if(paint.ink!==expectedInk)failures.push(route+' '+hex+' ink '+paint.ink+' != contextual ink '+expectedInk);
     if(writing&&paint.placeholder!==expectedPlaceholder)failures.push(route+' '+hex+' placeholder '+paint.placeholder+' != contextual placeholder '+expectedPlaceholder);
     if(paint.icon!==null&&paint.icon!==paint.ink)failures.push(route+' '+hex+' icon '+paint.icon+' != field ink '+paint.ink);
     const expectedOwner=target.owner;
     if(paint.owner!==expectedOwner)failures.push(route+' expected owner '+expectedOwner+' got '+paint.owner);
     if(paint.role!==target.role)failures.push(route+' expected role '+target.role+' got '+paint.role);
     if(target.controlType==='searchbox'&&paint.icon===null)failures.push(route+' missing search glyph');
   }
 }
 }finally{
   await info.attach('field-propagation',{body:JSON.stringify({preset,width,evidence,failures},null,2),contentType:'application/json'});
 }
 // Physical paper is a deliberate non-effect: changing window field
 // pigment must not change its stock or its contextual ink.
 for(const target of fieldContract.targets.filter(t=>t.controlType==='textbox')){
   const samples=evidence.filter(e=>e.route===target.route&&e.paint.surfaces!=='panels');
   if(samples.length){
     expect(samples).toHaveLength(fieldContract.variants.length);
     expect(new Set(samples.map(e=>e.paint.background)).size).toBe(1);
     expect(new Set(samples.map(e=>e.paint.ink)).size).toBe(1);
     expect(new Set(samples.map(e=>e.paint.placeholder)).size).toBe(1);
   }
 }
 expect(failures).toEqual([]);
});

for(const width of headingContract.widths)for(const preset of headingContract.presets)test('editable page heading typography is consistent across real routes / '+width,async({page},info)=>{
 test.setTimeout(180000);
 page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});
 await ready(page,'/needs');
 const panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 const evidence:unknown[]=[];
 for(const [typeface,lettering] of headingContract.variants as [string,string][]){
   await advanced(panel,'Lettering');
   await panel.getByRole('group',{name:'Lettering for',exact:true}).getByRole('radio',{name:'Headings',exact:true}).check();
   await panel.getByRole('group',{name:'Heading typeface',exact:true}).getByRole('radio',{name:typeface,exact:true}).check();
   await panel.getByRole('group',{name:'Heading lettering',exact:true}).getByRole('radio',{name:lettering,exact:true}).check();
   await panel.getByRole('button',{name:'Close customizer'}).click();
   const baselines=new Map<string,unknown>();
   for(const target of headingContract.targets){
     const route=target.route;
     await ready(page,route);
     if(target.state==='stage-one'){
       const entry=page.getByRole('button',{name:/^(?:Start check-in|Continue previous check-in)$/});
       await entry.click();
       await expect(page.locator('article[data-workflow-stage]')).toHaveAttribute('data-workflow-stage','1');
     }
     const title=page.locator('main h1[data-ui-owner="'+target.owner+'"][data-ui-role="'+target.role+'"]');
     await expect(title).toHaveCount(1);
     await expect(title).toBeVisible();
     const paint=await title.evaluate(el=>{
       const css=getComputedStyle(el),root=getComputedStyle(document.documentElement);
       return {font:css.fontFamily,case:css.textTransform,weight:css.fontWeight,size:css.fontSize,spacing:css.letterSpacing,line:css.lineHeight,recipe:root.getPropertyValue('--heading-font').trim()};
     });
     expect(paint.case,route).toBe(lettering==='Uppercase'?'uppercase':'none');
     expect(paint.font.replace(/['"\s]/g,''),route).toBe(paint.recipe.replace(/['"\s]/g,''));
     const baseline=baselines.get(target.role);
     if(baseline===undefined)baselines.set(target.role,paint);
     else expect(paint,route).toEqual(baseline);
     evidence.push({typeface,lettering,route,role:target.role,state:target.state??null,paint});
     expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),route).toBe(true);
   }
   await ready(page,'/needs');
   await editor(page);
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
 await info.attach('heading-propagation',{body:JSON.stringify({width,evidence},null,2),contentType:'application/json'});
});

const sectionContract=getContract('section-dialog-lettering');
for(const width of sectionContract.widths)for(const preset of sectionContract.presets)test('section and dialog heading typography / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(180000);
 page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/needs');
 const panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 const evidence:unknown[]=[];
 try{
 for(const [typeface,lettering] of sectionContract.variants as [string,string][]){
   await advanced(panel,'Lettering');
   await panel.getByRole('group',{name:'Lettering for',exact:true}).getByRole('radio',{name:'Headings',exact:true}).check();
   await panel.getByRole('group',{name:'Heading typeface',exact:true}).getByRole('radio',{name:typeface,exact:true}).check();
   await panel.getByRole('group',{name:'Heading lettering',exact:true}).getByRole('radio',{name:lettering,exact:true}).check();
   await panel.getByRole('button',{name:'Close customizer'}).click();
   const baselines=new Map<string,unknown>();
   for(const target of sectionContract.targets){
     await ready(page,target.route);
     let scope:Locator=page.locator('main');
     if(target.state==='menu'){
       await page.getByLabel('Primary navigation magnets').getByRole('button',{name:'Open menu',exact:true}).click();
       scope=page.getByRole('dialog',{name:'allneeds.app menu'});
     }else if(target.state==='customizer'){
       scope=await editor(page);
     }
     const title=scope.getByRole('heading',{name:target.label,exact:true}).and(scope.locator('[data-ui-owner="'+target.owner+'"][data-ui-role="'+target.role+'"]'));
     await expect(title).toHaveCount(1);
     await expect(title).toBeVisible();
     const paint=await title.evaluate(el=>{
       const css=getComputedStyle(el),root=getComputedStyle(document.documentElement);
       return {font:css.fontFamily,case:css.textTransform,weight:css.fontWeight,size:css.fontSize,spacing:css.letterSpacing,line:css.lineHeight,recipe:root.getPropertyValue('--heading-font').trim()};
     });
     const context=target.route+' '+target.label;
     expect(paint.case,context).toBe(lettering==='Uppercase'?'uppercase':'none');
     expect(paint.font.replace(/['"\s]/g,''),context).toBe(paint.recipe.replace(/['"\s]/g,''));
     const baseline=baselines.get(target.role);
     if(baseline===undefined)baselines.set(target.role,paint);
     else expect(paint,context).toEqual(baseline);
     evidence.push({preset,width,typeface,lettering,target,paint});
   }
   await ready(page,'/needs');
   await editor(page);
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('section-dialog-heading-propagation',{body:JSON.stringify({preset,width,evidence},null,2),contentType:'application/json'});}
});

const cardContract=getContract('strategy-card-lettering');
for(const width of cardContract.widths)for(const preset of cardContract.presets)test('strategy card typography across content sources / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(150000);
 page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});
 await ready(page,'/needs');
 await seedReviewedSharedFeed(page);
 await page.evaluate(()=>{
   const stamp=new Date().toISOString();
   localStorage.setItem('allneeds.v2.inventory',JSON.stringify({schemaVersion:1,savedAt:stamp,data:{items:[{id:'audit-freedom',title:'Synthetic strategy',description:'Take a short break.',need:'Freedom',needSlug:'freedom',needSlugs:['freedom'],tags:['freedom'],personal:true,sourceNeedPage:'freedom',strategySlug:'',createdAt:stamp,visibility:'private'}]}}));
 });
 const panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 const evidence:unknown[]=[];
 try{
 for(const [typeface,lettering] of cardContract.variants as [string,string][]){
   await advanced(panel,'Lettering');
   await panel.getByRole('group',{name:'Lettering for',exact:true}).getByRole('radio',{name:'Headings',exact:true}).check();
   await panel.getByRole('group',{name:'Heading typeface',exact:true}).getByRole('radio',{name:typeface,exact:true}).check();
   await panel.getByRole('group',{name:'Heading lettering',exact:true}).getByRole('radio',{name:lettering,exact:true}).check();
   await panel.getByRole('button',{name:'Close customizer'}).click();
   let baseline:unknown;
   for(const target of cardContract.targets){
     await ready(page,target.route);
     let scope:Locator;
     if(target.state==='active-deck')scope=page.locator('[data-strategy-deck] article[data-position="active"]');
     else if(target.state==='saved-card'){
       await openInventoryOptions(page);
       await page.getByRole('tab',{name:/Strategies/}).click();
       scope=page.locator('#inventory-strategy-audit-freedom');
     }else{
       // Use the real persisted public feed hydration path. The separate
       // transport test below must still prove refresh through the network.
       await expect(page.getByText('Read a character driven novel',{exact:true})).toBeVisible();
       scope=page.getByRole('feed',{name:'Shared strategies',exact:true}).locator('[data-strategy-card]').filter({has:page.getByRole('heading',{name:'Read a character driven novel',exact:true})});
     }
     const title=scope.locator('h3[data-ui-owner="'+target.owner+'"][data-ui-role="'+target.role+'"]');
     await expect(title).toHaveCount(1);
     await expect(title).toBeVisible();
     const paint=await title.evaluate(el=>{
       const css=getComputedStyle(el),root=getComputedStyle(document.documentElement);
       return {font:css.fontFamily,case:css.textTransform,weight:css.fontWeight,size:css.fontSize,spacing:css.letterSpacing,line:css.lineHeight,border:css.borderBottomStyle,borderWidth:css.borderBottomWidth,recipe:root.getPropertyValue('--heading-font').trim()};
     });
     expect(paint.case,target.route).toBe('none');
     expect(paint.font.replace(/['"\s]/g,''),target.route).toBe(paint.recipe.replace(/['"\s]/g,''));
     if(baseline===undefined)baseline=paint;else expect(paint,target.route).toEqual(baseline);
     evidence.push({preset,width,typeface,lettering,target,paint});
   }
   await ready(page,'/needs');await editor(page);
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('strategy-card-lettering',{body:JSON.stringify({preset,width,evidence},null,2),contentType:'application/json'});}
});

const focusContract=getContract('keyboard-focus');
for(const width of focusContract.widths)for(const preset of focusContract.presets)test('keyboard focus propagates across controls / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(150000);
 page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});
 await ready(page,'/needs');
 const panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 const evidence:unknown[]=[];
 try{
 for(const [choice,style] of focusContract.variants as [string,string][]){
   await advanced(panel,'Windows');
   await panel.getByRole('group',{name:'Keyboard focus',exact:true}).getByRole('radio',{name:choice,exact:true}).check();
   await panel.getByRole('button',{name:'Close customizer'}).click();
   for(const target of focusContract.targets){
     await ready(page,target.route);
     await expect(page.locator('html')).toHaveAttribute('data-theme-focus',style==='dotted'?'dot':'solid');
     const control=page.getByRole(target.state==='searchbox'?'searchbox':'button',{name:target.label,exact:true});
     await expect(control).toBeVisible();
     // Establish keyboard modality before programmatic focus on the specific
     // real control, rather than force :focus-visible with CDP.
     await page.keyboard.press('Tab');
     await control.focus();
     await expect(control).toBeFocused();
     const paint=await control.evaluate(el=>{
       const css=getComputedStyle(el);
       return {owner:el.getAttribute('data-ui-owner'),role:el.getAttribute('data-ui-role'),visible:el.matches(':focus-visible'),style:css.outlineStyle,width:css.outlineWidth,offset:css.outlineOffset};
     });
     evidence.push({preset,width,choice,target,paint});
     expect(paint.owner,target.route).toBe(target.owner);
     expect(paint.role,target.route).toBe(target.role);
     expect(paint.visible,target.route).toBe(true);
     expect(paint.style,target.route).toBe(style);
     expect(paint.width,target.route).toBe('2px');
     expect(paint.offset,target.route).toBe('-3px');
     await control.blur();
     expect(await control.evaluate(el=>el.matches(':focus-visible')),target.route).toBe(false);
   }
   await ready(page,'/needs');await editor(page);
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('keyboard-focus-propagation',{body:JSON.stringify({preset,width,evidence},null,2),contentType:'application/json'});}
});

test('shared feed refresh transport delivers the deterministic response',async({page},info)=>{
 test.setTimeout(90000);
 page.setDefaultTimeout(15000);
 const errors:string[]=[];
 page.on('requestfailed',req=>{if(req.url().includes('/api/strategies/feed?'))errors.push(req.failure()?.errorText??'unknown failure');});
 const requests=await routeReviewedSharedStrategies(page);
 try{
   await ready(page,'/feed');
   const title=page.getByRole('heading',{name:'Read a character driven novel',exact:true});
   await expect(title).toBeVisible({timeout:20000});
   const initial=requests.filter(r=>r.method==='GET'&&r.fulfilled).length;
   expect(initial).toBeGreaterThan(0);
   const refresh=page.getByRole('button',{name:'Refresh shared strategies',exact:true});
   await expect(refresh).toBeEnabled();
   await refresh.click();
   await expect.poll(()=>requests.filter(r=>r.method==='GET'&&r.fulfilled).length,{timeout:15000}).toBeGreaterThan(initial);
   await expect(page.getByText(/^Shared strategies refreshed at/)).toBeVisible();
   await expect(title).toBeVisible();
 }finally{await info.attach('feed-transport-diagnostics',{body:JSON.stringify({requests,errors},null,2),contentType:'application/json'});}
});

async function openCaption(page:Page,target:ContractTarget){
 await ready(page,target.route);
 if(target.state==='menu')await page.getByRole('button',{name:'Open menu',exact:true}).click();
 else if(target.state==='customizer')await editor(page);
 else if(target.state==='observation-help')await page.getByRole('button',{name:'Observation basics',exact:true}).click();
 const caption=page.locator('[role="dialog"] [data-ui-owner="'+target.owner+'"][data-ui-role="'+target.role+'"]:visible');
 await expect(caption).toHaveCount(1);
 return caption;
}
async function captionPaint(caption:Locator,custom:boolean){
 return caption.evaluate((el,custom)=>{
   const css=getComputedStyle(el);
   const probe=document.createElement('span');probe.hidden=true;el.append(probe);
   const printed=document.documentElement.getAttribute('data-theme-menu')==='print';
   try{
     probe.style.background=custom?'var(--caption-color)':printed?'var(--board-background)':'var(--surface-raised)';
     probe.style.color=custom?'var(--caption-ink)':printed?'var(--board-foreground)':'var(--material-paper-ink)';
     const expected=getComputedStyle(probe);
     return {actual:{bg:css.backgroundColor,image:css.backgroundImage,ink:css.color},expected:{bg:expected.backgroundColor,image:expected.backgroundImage,ink:expected.color},border:css.borderBottomWidth};
   }finally{probe.remove();}
 },custom);
}
const captionContract=getContract('window-caption-pigment');
for(const width of captionContract.widths)for(const preset of captionContract.presets)test('window caption pigment and restoration / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(150000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/needs');
 let panel=await editor(page);await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 const evidence:unknown[]=[];const initial=new Map<string,unknown>();
 try{
 for(const [index,value] of (captionContract.variants as string[]).entries()){
   await advanced(panel,'Windows');
   const source=panel.getByLabel('Title bar color source',{exact:true});
   await source.selectOption(value==='none'?'none':'custom');
   if(value!=='none'){const field=panel.getByLabel('Title bar color hex',{exact:true});await field.fill(value);await field.press('Enter');await expect(field).toHaveValue(value);}
   await panel.getByRole('button',{name:'Close customizer'}).click();
   for(const target of captionContract.targets){
     const caption=await openCaption(page,target);
     await expect(page.locator('html')).toHaveAttribute('data-theme-caption',value==='none'?'off':'on');
     const paint=await captionPaint(caption,value!=='none');
     evidence.push({preset,width,index,value,target,paint});
     expect(paint.actual,target.state).toEqual(paint.expected);
     // The persistent navigation caption is a second real consumer, not an
     // overlay. It disappears when title bars are disabled.
     const nav=page.locator('[data-primary-navigation] [data-ui-owner="WindowCaption"][data-caption-variant="navigation"]');
     await expect(nav).toHaveCount(1);
     if(value==='none')await expect(nav).toBeHidden();
     else {
       await expect(nav).toBeVisible();
       const navPaint=await captionPaint(nav,true);
       expect(navPaint.actual,'navigation caption').toEqual(navPaint.expected);
       evidence.push({preset,width,index,value,target:{...target,state:'navigation'},paint:navPaint});
     }
     if(index===0)initial.set(target.state!,paint.actual);
     if(index===captionContract.variants.length-1)expect(paint.actual,target.state).toEqual(initial.get(target.state!));
   }
   await ready(page,'/needs');panel=await editor(page);
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('window-caption-pigment',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});}
});
const modeContract=getContract('window-caption-mode');
for(const width of modeContract.widths)for(const preset of modeContract.presets)test('window caption material mode / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(120000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await ready(page,'/needs');
 let panel=await editor(page);await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 const evidence:unknown[]=[];const plain=new Map<string,unknown>();
 try{
 for(const value of modeContract.variants as string[]){
   await advanced(panel,'Layout');
   await panel.getByRole('group',{name:'Menu and panel headers',exact:true}).getByRole('radio',{name:value,exact:true}).check();
   await panel.getByRole('button',{name:'Close customizer'}).click();
   for(const target of modeContract.targets){
     const caption=await openCaption(page,target);
     await expect(page.locator('html')).toHaveAttribute('data-theme-menu',value==='Printed index'?'print':value==='Plain headers'?'plain':'desktop');
     const paint=await captionPaint(caption,false);
     expect(paint.actual,target.state).toEqual(paint.expected);
     if(value==='Plain headers')plain.set(target.state!,paint.actual);
     if(value==='Desktop menu')expect(paint.actual,target.state).toEqual(plain.get(target.state!));
     evidence.push({preset,width,value,target,paint});
   }
   await ready(page,'/needs');panel=await editor(page);
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('window-caption-mode',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});}
});
const labelContract=getContract('printed-field-caption-lettering');
for(const width of labelContract.widths)for(const preset of labelContract.presets)test('printed field caption typography / '+preset+' / '+width,async({page},info)=>{
 test.setTimeout(120000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await ready(page,'/needs');
 let panel=await editor(page);await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
 const evidence:unknown[]=[];
 try{
 for(const [typeface,lettering] of labelContract.variants as [string,string][]){
   await advanced(panel,'Lettering');
   await panel.getByRole('group',{name:'Lettering for',exact:true}).getByRole('radio',{name:'Headings',exact:true}).check();
   await panel.getByRole('group',{name:'Heading typeface',exact:true}).getByRole('radio',{name:typeface,exact:true}).check();
   await panel.getByRole('group',{name:'Heading lettering',exact:true}).getByRole('radio',{name:lettering,exact:true}).check();
   await panel.getByRole('button',{name:'Close customizer'}).click();
   const baselines=new Map<string,unknown>();
   for(const target of labelContract.targets){
     await ready(page,target.route);
     if(target.state==='history-settings'||target.state==='history-filters'||target.state==='journal-preference'){
       await page.getByRole('button',{name:'History settings',exact:true}).click();
       const history=page.getByRole('region',{name:'History settings',exact:true});
       await expect(history).toBeVisible();
       if(target.state==='history-filters')await history.getByText('Focus & compare',{exact:true}).click();
       if(target.state==='journal-preference'){
         await history.getByText('Journal preferences and backup',{exact:true}).click();
         await history.getByText('New entry preference',{exact:true}).click();
         await expect(history.getByLabel('Start new entries with',{exact:true})).toBeVisible();
       }
     }
     if(target.state==='body-clue-sheet'){
       const frame=await openCheckInClues(page);
       await frame.getByRole('button',{name:/^Body clues/}).click();
       await expect(page.getByRole('dialog',{name:'Body clues',exact:true})).toBeVisible();
     }
     const label=page.locator('[data-ui-owner="'+target.owner+'"][data-ui-role="'+target.role+'"]').and(page.getByText(target.label!,{exact:true}));
     await expect(label).toHaveCount(1);await expect(label).toBeVisible();
     const paint=await label.evaluate(el=>{const css=getComputedStyle(el);return {font:css.fontFamily,case:css.textTransform,weight:css.fontWeight,size:css.fontSize,line:css.lineHeight,recipe:css.getPropertyValue('--heading-font').trim()};});
     expect(paint.case).toBe(lettering==='Uppercase'?'uppercase':'none');
     expect(paint.font.replace(/['"\s]/g,'')).toBe(paint.recipe.replace(/['"\s]/g,''));
     if(baselines.has(target.role))expect(paint).toEqual(baselines.get(target.role));
     else baselines.set(target.role,paint);
     evidence.push({preset,width,typeface,lettering,target,paint});
   }
   await ready(page,'/needs');panel=await editor(page);
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('printed-field-caption-lettering',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});}
});
