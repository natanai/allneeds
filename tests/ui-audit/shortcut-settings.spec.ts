import {readFileSync} from 'node:fs';
import type {Locator,Page} from '@playwright/test';
import {expect,test,openCheckInClues,expectAppearanceCommit} from '../e2e/fixtures';
import type { AppearanceKey } from '../../src/features/customizer/appearanceOptions';
type Target={route:string;state:'home'|'preview'|'checkin';owner:string;role:string;selector:string;property:string;token:string;count:number};
type Contract={id:string;presets:string[];widths:number[];variants:string[];derivedChannels:string[];targets:Target[];directPigment:boolean;editor:{key:string;group:string;subgroup:string|null;label:string}};
type Arrangement='modular'|'preserved';
const allContracts=(JSON.parse(readFileSync('docs/canonical-ui-setting-matrix.json','utf8')) as {contracts:Contract[]}).contracts;
const contracts=allContracts.filter(c=>c.id.startsWith('shortcut-setting-'));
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
 await panel.getByLabel('Edit appearance', { exact: true }).selectOption(c.editor.group);
 if(c.editor.subgroup)await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:c.editor.subgroup,exact:true}).check();
 await panel.getByLabel(c.editor.label+' source',{exact:true}).selectOption('custom');
 const input=panel.getByLabel(c.editor.label+' hex',{exact:true});
 await input.fill(hex);await expect(input).toHaveValue(hex);
 await input.press('Enter');await expect(input).toHaveValue(hex);
}
async function setArrangement(panel:Locator,arrangement:Arrangement){
 await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Doorways');
 await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:'Housing',exact:true}).check();
 await panel.getByRole('group',{name:'Shortcut composition',exact:true}).getByRole('radio',{name:arrangement==='modular'?'Compact group':'Spaced columns',exact:true}).check();
}
async function capture(scope:Locator,target:Target,hex:string,direct:boolean){
 const items=scope.locator(target.selector);
 await expect(items).toHaveCount(target.count);
 const values=[];
 for(const item of await items.all()){
   await expect(item).toBeVisible();
   await expect(item.locator('xpath=ancestor-or-self::*[@data-ui-owner="'+target.owner+'"][1]')).toHaveAttribute('data-ui-owner',target.owner);
   const read=()=>item.evaluate((el,t)=>{
     const root=document.documentElement;
     const raw=getComputedStyle(root).getPropertyValue(t.token).trim();
     const probe=document.createElement('span');probe.hidden=true;document.body.append(probe);
     try{
       probe.style.setProperty(t.property,'var('+t.token+')','important');
       return {raw,actual:getComputedStyle(el).getPropertyValue(t.property),expected:getComputedStyle(probe).getPropertyValue(t.property)};
     }finally{probe.remove();}
   },target);
   await expect.poll(async()=>{
     const current=await read();
     return current.actual===current.expected&&(!direct||current.raw.toUpperCase()===hex.toUpperCase());
   },{timeout:10000,message:target.state+' '+target.selector+' must settle to the actual derived pigment'}).toBe(true);
   const result=await read();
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
 return openCheckInClues(page);
}
for(const c of contracts)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('shortcut color propagation / '+c.editor.key+' / '+width,async({page},info)=>{
 test.setTimeout(210000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/');
 let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(c.presets[0]!);
 const evidence:{target:Target;hex:string;arrangement:Arrangement;values:Awaited<ReturnType<typeof capture>>}[]=[];
 const housing:Record<string,string>[]=[];
 try{
   for(const hex of c.variants){
     await setColor(panel,c,hex);
     for(const arrangement of ['modular','preserved'] as const){
       await setArrangement(panel,arrangement);
       const preview=panel.locator('[data-ui-owner="ShortcutSample"]');
       await expect(preview).toHaveCount(3);
       // Both arrangements use the same editable material, with different
       // initial geometry. Check the real preview and home, not a swatch.
       for(const target of c.targets.filter(t=>t.state==='preview'))evidence.push({target,hex,arrangement,values:await capture(panel,target,hex,c.directPigment)});
       await panel.getByRole('button',{name:'Close customizer'}).click();
       await ready(page,'/');
       await expect(page.locator('html')).toHaveAttribute('data-theme-doorcomposition',arrangement);
       const home=page.getByLabel('Home shortcuts',{exact:true});
       await expect(home).toHaveAttribute('data-ready','true');
       await expect(home.locator('[data-home-part]')).toHaveCount(6);
       for(const target of c.targets.filter(t=>t.state==='home'))evidence.push({target,hex,arrangement,values:await capture(home,target,hex,c.directPigment)});
       housing.push(await homeFaces(home));
       if(arrangement==='modular')panel=await editor(page);
     }
     if(c.targets.some(t=>t.state==='checkin')){
       const stage=await checkin(page);
       for(const target of c.targets.filter(t=>t.state==='checkin'))evidence.push({target,hex,arrangement:'preserved',values:await capture(stage,target,hex,c.directPigment)});
     }
     await ready(page,'/');panel=await editor(page);
   }
   for(const target of c.targets){
     const samples=evidence.filter(e=>e.target===target);
     expect(samples).toHaveLength(c.variants.length*(target.state==='checkin'?1:2));
     for(let i=0;i<target.count;i++)expect(new Set(samples.map(s=>s.values[i].actual)).size,target.state+' '+target.selector+' visible delta').toBeGreaterThan(1);
     if(target.state!=='checkin')for(const hex of c.variants){
       const pair=samples.filter(s=>s.hex===hex);
       expect(pair).toHaveLength(2);
       expect(pair[0].values).toEqual(pair[1].values);
     }
   }
   for(const tone of tones){
     const changed= c.editor.key==='door'+({observations:'observation',feelings:'feeling',needs:'need'} as const)[tone as 'observations'|'feelings'|'needs'];
     expect(new Set(housing.map(h=>h[tone])).size,tone+' housing independence').toBe(changed?2:1);
   }
   await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('shortcut-color-propagation',{body:JSON.stringify({setting:c.editor.key,width,evidence,housing},null,2),contentType:'application/json'});}
});

const composition=allContracts.find(c=>c.id==='home-arrangement-setting');
if(!composition)throw Error('Missing home arrangement contract');
for(const width of composition.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('home arrangement propagation / '+width,async({page},info)=>{
 test.setTimeout(120000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/');
 let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption('Default');
 await setArrangement(panel,'modular');
 // Set a small but readable face so both phone and desktop have measurable
 // free spacing. At maximum widths the arrangement may legitimately coincide.
 const range=panel.getByRole('slider',{name:'Housing width',exact:true});
 await range.fill('64');await expect(range).toHaveValue('64');
 await panel.getByRole('button',{name:'Close customizer'}).click();
 const board=page.getByLabel('Home shortcuts',{exact:true});
 const snapshot=async()=>{
   await expect(board).toHaveAttribute('data-ready','true');
   await expect(board.locator('[data-home-part="device"]')).toHaveCount(3);
   await expect(board.locator('[data-home-part="caption"]')).toHaveCount(3);
   await expect(board.getByRole('switch')).toHaveCount(0);
   return board.locator('[data-home-part="device"] [data-ui-owner="DeviceFace"]').evaluateAll(els=>els.map(el=>{
     const r=el.getBoundingClientRect(),s=getComputedStyle(el);
     return {x:r.x,y:r.y,width:r.width,height:r.height,paint:s.backgroundColor,shadow:s.boxShadow,radius:s.borderRadius};
   }));
 };
 const gap=(rows:Awaited<ReturnType<typeof snapshot>>)=>rows[1].x-rows[0].x;
 await ready(page,'/');
 const compact=await snapshot();
 panel=await editor(page);await setArrangement(panel,'preserved');
 await panel.getByRole('button',{name:'Close customizer'}).click();
 await expect(page.locator('html')).toHaveAttribute('data-theme-doorcomposition','preserved');
 await expect.poll(async()=>gap(await snapshot()),{timeout:10000}).toBeGreaterThan(gap(compact)+1);
 const spaced=await snapshot();
 // A layout preference must not silently change paint, shape or object size.
 const material=(rows:Awaited<ReturnType<typeof snapshot>>)=>rows.map(({x,y,...rest})=>rest);
 expect(material(spaced)).toEqual(material(compact));
 await ready(page,'/');
 const reloaded=await snapshot();
 expect(gap(reloaded)).toBeCloseTo(gap(spaced),0);
 expect(material(reloaded)).toEqual(material(spaced));
 await info.attach('home-arrangement',{body:JSON.stringify({width,compact,spaced,reloaded},null,2),contentType:'application/json'});
});

/** Measure real geometry in the shared face, in the actual editor, live
 * home and active Check-in. Ratios use the actual parent housing width
 * or height rather than guessing pixel dimensions from a CSS token. */
type GeometryTarget={state:'home'|'preview'|'checkin';route:string;owner:string;role:string;selector:string;count:number};
type GeometryContract={id:string;variants:number[];widths:number[];derivedChannels:string[];targets:GeometryTarget[];metric:'width'|'ratioHeight'|'relativeWidth'|'relativeHeight'|'radius'|'padding'|'font'|'relativeFont'|'position';editor:{key:string;group:string;subgroup:string;label:string}};
const geometryContracts=allContracts.filter(c=>c.id.startsWith('shortcut-geometry-')) as unknown as GeometryContract[];
async function measureGeometry(scope:Locator,target:GeometryTarget,metric:GeometryContract['metric'],expectedValue:number){
 const items=scope.locator(target.selector);
 await expect(items).toHaveCount(target.count);
 const readings=[];
 for(const item of await items.all()){
   await expect(item).toBeVisible();
   await expect(item.locator('xpath=ancestor-or-self::*[@data-ui-owner="'+target.owner+'"][1]')).toHaveAttribute('data-ui-owner',target.owner);
   const read=()=>item.evaluate((el,metric)=>{
     const rect=el.getBoundingClientRect(), css=getComputedStyle(el);
     const housing=el.closest('[data-shortcut-face]');
     const face=housing?.getBoundingClientRect();
     let value:number;
     switch(metric){
       case 'width':value=rect.width;break;
       case 'ratioHeight':value=100*rect.height/rect.width;break;
       case 'relativeWidth':value=100*rect.width/face!.width;break;
       case 'relativeHeight':value=100*rect.height/face!.height;break;
       case 'radius':value=parseFloat(css.borderTopLeftRadius);break;
       case 'padding':value=parseFloat(css.paddingTop);break;
       case 'font':value=parseFloat(css.fontSize);break;
       case 'relativeFont':value=100*parseFloat(css.fontSize)/face!.width;break;
       case 'position':value=100*(rect.y+rect.height/2-face!.y)/face!.height;break;
     }
     return {value,computed:css.getPropertyValue('border-top-left-radius'),pigment:housing?getComputedStyle(housing).backgroundColor:null,width:rect.width,height:rect.height};
   },metric);
   const tolerance=['relativeWidth','relativeHeight','ratioHeight','relativeFont','position'].includes(metric)?2:.5;
   // WebKit may expose the previous descendant style/layout for one frame
   // even after the new root declaration has been committed. Require the
   // exact same geometry tolerance as the final assertions, never a delay.
   await expect.poll(async()=>Math.abs((await read()).value-expectedValue),{timeout:10000,message:target.state+' '+target.selector+' '+metric+' must reach '+expectedValue}).toBeLessThan(tolerance);
   readings.push(await read());
 }
 return readings;
}
for(const c of geometryContracts)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('shortcut geometry propagation / '+c.editor.key+' / '+width,async({page},info)=>{
 test.setTimeout(180000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/');
 let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption('Default');
 const evidence:{target:GeometryTarget;value:number;readings:Awaited<ReturnType<typeof measureGeometry>>}[]=[];
 try{
  for(const value of c.variants){
    await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Doorways');
    await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:c.editor.subgroup,exact:true}).check();
    const range=panel.getByRole('slider',{name:c.editor.label,exact:true});
    await range.fill(String(value));await expect(range).toHaveValue(String(value));
    await expectAppearanceCommit(page,c.editor.key as AppearanceKey,value,c.derivedChannels);
    const preview=c.targets.find(t=>t.state==='preview')!;
    evidence.push({target:preview,value,readings:await measureGeometry(panel,preview,c.metric,value)});
    await panel.getByRole('button',{name:'Close customizer'}).click();
    await ready(page,'/');
    const home=c.targets.find(t=>t.state==='home')!;
    const board=page.getByLabel('Home shortcuts',{exact:true});
    await expect(board).toHaveAttribute('data-ready','true');
    evidence.push({target:home,value,readings:await measureGeometry(board,home,c.metric,value)});
    const stage=await checkin(page);
    const checkinTarget=c.targets.find(t=>t.state==='checkin')!;
    evidence.push({target:checkinTarget,value,readings:await measureGeometry(stage,checkinTarget,c.metric,value)});
    await ready(page,'/');panel=await editor(page);
  }
  for(const target of c.targets){
    const samples=evidence.filter(e=>e.target===target);
    expect(samples).toHaveLength(2);
    for(let i=0;i<target.count;i++){
      const a=samples[0]!.readings[i]!,b=samples[1]!.readings[i]!;
      // A measured delta, independent of pigment. Subpixel rounding and
      // responsive geometry can differ slightly across engines.
      expect(b.value-a.value,target.state+' '+c.editor.key+' visible delta').toBeGreaterThan(.5);
      expect(b.pigment).toBe(a.pigment);
      if(c.metric==='width'||c.metric==='radius'||c.metric==='padding'||c.metric==='font'){
        expect(a.value).toBeCloseTo(c.variants[0]!,0);
        expect(b.value).toBeCloseTo(c.variants[1]!,0);
      }
      if(c.metric==='ratioHeight'||c.metric==='relativeWidth'||c.metric==='relativeHeight'||c.metric==='relativeFont'||c.metric==='position'){
        expect(Math.abs(a.value-c.variants[0]!)).toBeLessThan(2);
        expect(Math.abs(b.value-c.variants[1]!)).toBeLessThan(2);
      }
    }
  }
  await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('shortcut-geometry',{body:JSON.stringify({setting:c.editor.key,width,evidence},null,2),contentType:'application/json'});}
});

for(const width of [390,1280].filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('home mount propagation / '+width,async({page},info)=>{
 test.setTimeout(120000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/');
 let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption('Classic');
 const evidence:unknown[]=[];
 const sample=(scope:Locator)=>scope.evaluate(el=>{
   const css=getComputedStyle(el);
   return {ink:css.color,background:css.backgroundColor,image:css.backgroundImage,
      edge:css.borderTopWidth,shadow:css.boxShadow};
 });
 const printed=page.getByLabel('Home shortcuts',{exact:true}).locator('[data-home-print="top"]');
 for(const [mount,label] of [['board','Magnet board'],['sheet','Reading sheet'],['canvas','Open desktop']] as const){
   await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Doorways');
   await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:'Housing',exact:true}).check();
   await panel.getByRole('group',{name:'Home panel',exact:true}).getByRole('radio',{name:label,exact:true}).check();
   await expectAppearanceCommit(page,'mount',mount,['data-theme-mount']);
   const preview=panel.locator('[data-home-mount-preview]');
   await expect(preview).toBeVisible();
   await contextualPaint(preview,'color',mount==='board'?'var(--board-foreground)':mount==='sheet'?'var(--material-paper-ink)':'var(--canvas-ink)');
   const previewPaint=await sample(preview);
   await panel.getByRole('button',{name:'Close customizer'}).click();
   await ready(page,'/');
   const home=page.locator('main[data-page-surface="home"]');
   await expect(page.locator('html')).toHaveAttribute('data-theme-mount',mount);
   await expect(printed).toBeVisible();
   await expect(printed).toHaveCSS('color',previewPaint.ink);
   const paint=await sample(home);
   expect(paint.ink).toBe(previewPaint.ink);
   expect(paint.edge).toBe(previewPaint.edge);
   expect(paint.shadow).toBe(previewPaint.shadow);
   if(mount!=='canvas'){
      expect(paint.background).toBe(previewPaint.background);
      expect(paint.image).toBe(previewPaint.image);
   }else{
      expect(paint.background).toBe('rgba(0, 0, 0, 0)');
      expect(paint.image).toBe('none');
   }
   await expect(home.locator('[data-home-part]')).toHaveCount(6);
   evidence.push({mount,paint,previewPaint});
   panel=await editor(page);
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
 await info.attach('home-mount',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
});

type ChoiceContract={id:string;variants:string[];widths:number[];metric:'silhouette'|'recess'|'key'|'caption';editor:{key:string;group:string;subgroup:string;label:string}};
const choices=allContracts.filter(c=>c.id.startsWith('instrument-choice-')) as unknown as ChoiceContract[];
async function readChoices(scope:Locator,faces:number,c:ChoiceContract,value:string){
 const housing=scope.locator('[data-shortcut-face]');
 const captions=scope.locator('[data-shortcut-caption]');
 await expect(housing).toHaveCount(faces);await expect(captions).toHaveCount(faces);
 const readings=[];
 for(const face of await housing.all()){
  await expect(face).toBeVisible();
  const read=()=>face.evaluate(el=>{
   const css=getComputedStyle(el),art=el.querySelector('[data-shortcut-art]')!,ink=art.querySelector('[data-shortcut-ink]')!,key=el.querySelector('[data-shortcut-key]')!;
   const a=getComputedStyle(art),k=getComputedStyle(key);
   return {pigment:css.backgroundColor,radius:css.borderTopLeftRadius,clip:css.clipPath,artBg:a.backgroundColor,artShadow:a.boxShadow,artInk:getComputedStyle(ink).display,keyDisplay:k.display};
  });
  await expect.poll(async()=>{
    const r=await read();
    if(c.metric==='silhouette')return value==='Capsule'?r.radius==='999px':value==='Folded corner'?r.clip.includes('polygon'):r.clip==='none'&&r.radius!=='999px';
    if(c.metric==='recess')return (r.artBg==='rgba(0, 0, 0, 0)')===(value==='Hide')&&(r.artShadow==='none')===(value==='Hide')&&r.artInk!=='none';
    if(c.metric==='key')return (r.keyDisplay==='none')===(value==='Hide');
    return true;
  },{timeout:10000,message:c.editor.key+' '+value+' must reach the rendered instrument'}).toBe(true);
  const reading=await read();
  if(c.metric==='silhouette'){
   if(value==='Capsule')expect(reading.radius).toBe('999px');
   if(value==='Folded corner')expect(reading.clip).toContain('polygon');
   if(value==='Rectangle')expect(reading.clip).toBe('none');
  }
  if(c.metric==='recess'){
   expect(reading.artBg==='rgba(0, 0, 0, 0)').toBe(value==='Hide');
   expect(reading.artShadow==='none').toBe(value==='Hide');
   expect(reading.artInk).not.toBe('none');
  }
  if(c.metric==='key')expect(reading.keyDisplay==='none').toBe(value==='Hide');
  readings.push(reading);
 }
 const readCaptions=()=>captions.evaluateAll(els=>els.map(el=>{const css=getComputedStyle(el);return {fill:css.backgroundColor,shadow:css.boxShadow};}));
 if(c.metric==='caption')await expect.poll(async()=>(await readCaptions()).every(r=>(r.fill==='rgba(0, 0, 0, 0)')===(value==='Hide')&&(r.shadow==='none')===(value==='Hide')),{timeout:10000,message:'caption backing '+value+' must reach actual caption paint'}).toBe(true);
 const captionPaint=await readCaptions();
 if(c.metric==='caption')for(const caption of captionPaint){
   expect(caption.fill==='rgba(0, 0, 0, 0)').toBe(value==='Hide');
   expect(caption.shadow==='none').toBe(value==='Hide');
 }
 return {readings,captionPaint};
}
for(const c of choices)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('instrument choice propagation / '+c.editor.key+' / '+width,async({page},info)=>{
 test.setTimeout(180000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/');let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption('Default');
 const samples:{state:string;value:string;data:Awaited<ReturnType<typeof readChoices>>}[]=[];
 for(const value of c.variants){
   await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Doorways');
   await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:c.editor.subgroup,exact:true}).check();
   if(c.metric==='silhouette')await panel.getByLabel(c.editor.label,{exact:true}).selectOption({label:value});
   else await panel.getByRole('group',{name:c.editor.label,exact:true}).getByRole('radio',{name:value,exact:true}).check();
   const saved=c.metric==='silhouette'?({Rectangle:'rect',Capsule:'capsule','Folded corner':'icons'} as Record<string,string>)[value]:value==='Show'?'on':'off';
   if(!saved)throw Error('Unmapped instrument choice '+value);
   await expectAppearanceCommit(page,c.editor.key as AppearanceKey,saved,['data-theme-'+c.editor.key]);
   samples.push({state:'preview',value,data:await readChoices(panel,3,c,value)});
   await panel.getByRole('button',{name:'Close customizer'}).click();
   await ready(page,'/');
   const home=page.getByLabel('Home shortcuts',{exact:true});await expect(home).toHaveAttribute('data-ready','true');
   samples.push({state:'home',value,data:await readChoices(home,3,c,value)});
   const stage=await checkin(page);
   samples.push({state:'checkin',value,data:await readChoices(stage,2,c,value)});
   const bodyTrigger=stage.getByRole('button',{name:/^Body clues/});
   await bodyTrigger.focus();await expect(bodyTrigger).toBeFocused();
   await bodyTrigger.press('Enter');
   await expect(page.getByRole('dialog',{name:'Body clues',exact:true})).toBeVisible();
   await ready(page,'/');panel=await editor(page);
 }
 for(const state of ['home','preview','checkin']){
  const rows=samples.filter(s=>s.state===state);
  expect(rows).toHaveLength(c.variants.length);
  for(const row of rows)expect(row.data.readings.map(r=>r.pigment)).toEqual(rows[0]!.data.readings.map(r=>r.pigment));
  expect(new Set(rows.map(r=>JSON.stringify(r.data))).size).toBe(c.variants.length);
 }
 await panel.getByRole('button',{name:'Close customizer'}).click();
 await info.attach('instrument-choices',{body:JSON.stringify(samples,null,2),contentType:'application/json'});
});

type PressContract={id:string;variants:number[];widths:number[];metric:'travel'|'duration';editor:{key:string;group:string;label:string}};
const pressContracts=allContracts.filter(c=>c.id.startsWith('instrument-press-')) as unknown as PressContract[];
for(const c of pressContracts)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('instrument press propagation / '+c.editor.key+' / '+width,async({page},info)=>{
 test.setTimeout(180000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'no-preference'});
 await ready(page,'/');let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption('Default');
 const samples:{state:string;value:number;paint:{travel:number;duration:number}}[]=[];
 for(const value of c.variants){
   await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Materials');
   const range=panel.getByRole('slider',{name:c.editor.label,exact:true});await range.fill(String(value));await expect(range).toHaveValue(String(value));
   await expectAppearanceCommit(page,c.editor.key as AppearanceKey,value,[c.metric==='travel'?'--shortcut-travel':'--shortcut-motion']);
   await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Doorways');
   const preview=panel.getByRole('button',{name:'Preview Observations shortcut press'});
   // In the editor use a normal click after the held press so focus stays
   // inside the Customizer. Mouse-up outside may dismiss the overlay.
   await preview.focus();
   const previewKey=preview.locator('[data-shortcut-key]');
   const box=await previewKey.boundingBox();if(!box)throw Error('No preview key');
   await page.mouse.move(box.x+box.width/2,box.y+box.height/2);await page.mouse.down();
   try{
     await expect(preview).toHaveAttribute('data-pressed','true');
     const travel=()=>previewKey.evaluate(el=>new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
     const expected=await previewKey.evaluate(el=>parseFloat(getComputedStyle(el).getPropertyValue('--shortcut-travel')));
     await expect.poll(travel).toBeCloseTo(expected,1);
     samples.push({state:'preview',value,paint:{travel:await travel(),duration:await previewKey.evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration)*1000)}});
   }finally{await page.mouse.up();}
   await expect(preview).toHaveAttribute('data-pressed','false');
   await panel.getByRole('button',{name:'Close customizer'}).click();
   await ready(page,'/');
   const device=page.getByLabel('Home shortcuts',{exact:true}).getByRole('link',{name:'Observations',exact:true});
   // Hold and release a real pointer activation. It navigates exactly once.
   await device.focus();
   const key=device.locator('[data-shortcut-key]');const homeBox=await key.boundingBox();if(!homeBox)throw Error('No home key');
   await page.mouse.move(homeBox.x+homeBox.width/2,homeBox.y+homeBox.height/2);await page.mouse.down();
   try{
    await expect(device).toHaveAttribute('data-pressed','true');
    const read=()=>key.evaluate(el=>new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
    const expected=await key.evaluate(el=>parseFloat(getComputedStyle(el).getPropertyValue('--shortcut-travel')));
    await expect.poll(read).toBeCloseTo(expected,1);
    samples.push({state:'home',value,paint:{travel:await read(),duration:await key.evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration)*1000)}});
    await expect(page.getByRole('link',{name:'Observations word magnet',exact:true})).not.toHaveAttribute('data-pressed','true');
   }finally{await page.mouse.up();}
   await expect(page).toHaveURL(/\/observations$/);
   const stage=await checkin(page);const body=stage.getByRole('button',{name:/^Body clues/});
   const bodyKey=body.locator('[data-shortcut-key]');const clueBox=await bodyKey.boundingBox();if(!clueBox)throw Error('No clue key');
   await page.mouse.move(clueBox.x+clueBox.width/2,clueBox.y+clueBox.height/2);await page.mouse.down();
   try{
    await expect(body).toHaveAttribute('data-pressed','true');
    const read=()=>bodyKey.evaluate(el=>new DOMMatrixReadOnly(getComputedStyle(el).transform).m42);
    const expected=await bodyKey.evaluate(el=>parseFloat(getComputedStyle(el).getPropertyValue('--shortcut-travel')));
    await expect.poll(read).toBeCloseTo(expected,1);
    samples.push({state:'checkin',value,paint:{travel:await read(),duration:await bodyKey.evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration)*1000)}});
   }finally{await page.mouse.up();}
   await expect(page.getByRole('dialog',{name:'Body clues',exact:true})).toBeVisible();
   await ready(page,'/');panel=await editor(page);
 }
 for(const sample of samples)expect(sample.paint[c.metric],sample.state).toBeCloseTo(sample.value,1);
 await panel.getByRole('button',{name:'Close customizer'}).click();
 // Reduced motion must still permit the same native button activation.
 await page.emulateMedia({reducedMotion:'reduce'});
 const stage=await checkin(page),body=stage.getByRole('button',{name:/^Body clues/});
 await body.press('Enter');
 await expect(page.getByRole('dialog',{name:'Body clues',exact:true})).toBeVisible();
 await info.attach('instrument-press',{body:JSON.stringify(samples,null,2),contentType:'application/json'});
});

type GapContract={id:string;variants:number[];widths:number[];derivedChannels:string[];editor:{key:string;group:string;subgroup:string|null;label:string}};
const gapContracts=allContracts.filter(c=>c.id.startsWith('instrument-gap-')) as unknown as GapContract[];
async function readGap(scope:Locator,context:'home'|'preview'|'checkin',caption:boolean){
 const targets=context==='home'?scope.locator('[data-home-part="device"]'):scope.locator('[data-shortcut-link]');
 const count=context==='checkin'?2:3;
 await expect(targets).toHaveCount(count);
 if(caption){
   const values:number[]=[];
   for(let i=0;i<count;i++){
     const face=await targets.nth(i).boundingBox();
     const label=await (context==='home'?scope.locator('[data-home-part="caption"]').nth(i):targets.nth(i).locator('[data-shortcut-caption]')).boundingBox();
     const device=await (context==='home'?targets.nth(i):targets.nth(i).locator('[data-shortcut-face]')).boundingBox();
     if(!face||!label||!device)throw Error('Missing physical objects');
     values.push(label.y-device.y-device.height);
   }
   return values;
 }
 // In the packed layout, column width is the wider object, the caption.
 // In preview and Clues, the native button fills the column.
 const columns=context==='home'?scope.locator('[data-home-part="caption"]'):targets;
 const a=await columns.nth(0).boundingBox(),b=await columns.nth(1).boundingBox();
 if(!a||!b)throw Error('Missing physical columns');
 return [b.x-a.x-a.width];
}
for(const c of gapContracts)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('instrument gap propagation / '+c.editor.key+' / '+width,async({page},info)=>{
 test.setTimeout(180000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/');let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption('Default');await setArrangement(panel,'modular');
 const housing=panel.getByRole('slider',{name:'Housing width',exact:true});await housing.fill('64');
 await expectAppearanceCommit(page,'doorwidth',64,['--shortcut-width']);
 const caption=c.editor.key==='doorlabelgap';
 const evidence:{state:string;value:number;geometry:number[]}[]=[];
 for(const value of c.variants){
    await panel.getByLabel('Edit appearance', { exact: true }).selectOption(c.editor.group);
    if(c.editor.subgroup)await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:c.editor.subgroup,exact:true}).check();
    const control=panel.getByRole('slider',{name:c.editor.label,exact:true});await control.fill(String(value));
    await expectAppearanceCommit(page,c.editor.key as AppearanceKey,value,c.derivedChannels);
    await panel.getByLabel('Edit appearance', { exact: true }).selectOption('Doorways');
    const preview=panel.locator('[data-home-mount-preview]');
    await expect.poll(async()=>(await readGap(preview,'preview',caption)).every(gap=>Math.abs(gap-value)<1.5),{timeout:10000,message:'preview actual spacing '+value}).toBe(true);
    evidence.push({state:'preview',value,geometry:await readGap(preview,'preview',caption)});
    await panel.getByRole('button',{name:'Close customizer'}).click();await ready(page,'/');
    const home=page.getByLabel('Home shortcuts',{exact:true});await expect(home).toHaveAttribute('data-ready','true');
    await expect.poll(async()=>(await readGap(home,'home',caption)).every(gap=>Math.abs(gap-value)<1.5),{timeout:10000,message:'home actual spacing '+value}).toBe(true);
    evidence.push({state:'home',value,geometry:await readGap(home,'home',caption)});
    const stage=await checkin(page);
    await expect.poll(async()=>(await readGap(stage,'checkin',caption)).every(gap=>Math.abs(gap-value)<1.5),{timeout:10000,message:'checkin actual spacing '+value}).toBe(true);
    evidence.push({state:'checkin',value,geometry:await readGap(stage,'checkin',caption)});
    await ready(page,'/');panel=await editor(page);
 }
 for(const row of evidence)for(const observed of row.geometry)expect(Math.abs(observed-row.value),row.state+' measured gap').toBeLessThan(1.5);
 await panel.getByRole('button',{name:'Close customizer'}).click();
 await info.attach('instrument-spacing',{body:JSON.stringify(evidence,null,2),contentType:'application/json'});
});

type ContextContract={id:string;variants:(string|number)[];widths:number[];presets:string[];derivedChannels:string[];editor:{key:AppearanceKey;group:string;label:string;kind:'range'|'choice'|'color'|'select';choices?:Record<string,string>}};
const contexts=allContracts.filter(c=>c.id.startsWith('contextual-setting-')) as unknown as ContextContract[];
async function contextualPaint(scope:Locator,property:string,expression:string){
 await expect(scope).toBeVisible();
 const read=()=>scope.evaluate((el,{property,expression})=>{
   const actual=getComputedStyle(el).getPropertyValue(property);
   const probe=document.createElement('span');probe.hidden=true;el.append(probe);
   try{probe.style.setProperty(property,expression,'important');return {actual,expected:getComputedStyle(probe).getPropertyValue(property)};}finally{probe.remove();}
 },{property,expression});
 await expect.poll(async()=>{const current=await read();return current.actual===current.expected;},{timeout:10000,message:property+' must equal '+expression}).toBe(true);
 const sample=await read();
 expect(sample.actual).toBe(sample.expected);
 return sample.actual;
}
for(const c of contexts)for(const width of c.widths.filter(w=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||w===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH)))test('contextual setting propagation / '+c.editor.key+' / '+width,async({page},info)=>{
 test.setTimeout(180000);page.setDefaultTimeout(15000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await ready(page,'/needs');let panel=await editor(page);
 await panel.getByLabel('Preset',{exact:true}).selectOption(c.presets[0]!);
 const {key,group,label,kind}=c.editor;
 if(key==='accent'){
   const toggle=panel.getByRole('switch',{name:'Check-In',exact:true});
   if(!await toggle.isChecked())await panel.getByText('Check-In',{exact:true}).click();
   await expect(toggle).toBeChecked();
   await expect(page.getByLabel('Primary navigation magnets').locator('[data-magnet-id="nav-check-in"]')).toBeVisible();
 }
 const evidence:{value:string|number;actual:unknown}[]=[];
 try{
 for(const value of c.variants){
   await panel.getByLabel('Edit appearance', { exact: true }).selectOption(group);
   if(kind==='range'){
     const slider=panel.getByRole('slider',{name:label,exact:true});
     await slider.fill(String(value));await expect(slider).toHaveValue(String(value));
   }else if(kind==='select'){
     await panel.getByLabel(label,{exact:true}).selectOption(String(value));
   }else if(kind==='choice'){
     await panel.getByRole('group',{name:label,exact:true}).getByRole('radio',{name:c.editor.choices![String(value)],exact:true}).check();
   }else{
     await panel.getByLabel(label+' source',{exact:true}).selectOption('custom');
     const hex=panel.getByLabel(label+' hex',{exact:true});await hex.fill(String(value));await hex.press('Enter');
   }
   await expectAppearanceCommit(page,key,value,c.derivedChannels.filter(ch=>!ch.startsWith('meta:')));
   await panel.getByRole('button',{name:'Close customizer'}).click();
   if(key==='surfaces'){
     const rows=[];
     for(const [route,surface] of [['/needs','objects'],['/observations','reading']] as const){
       await ready(page,route);
       const shell=page.locator('main[data-ui-owner="PageShell"]');
       await expect(shell).toHaveAttribute('data-page-surface',surface);
       await expect(shell).not.toHaveAttribute('data-page-frame-active','true');
       const mounted=value==='mounted'||(value==='adaptive'&&surface==='objects');
       const paint=await contextualPaint(shell,'background-color',mounted?'var(--board-base)':value==='panels'?'var(--quiet)':'var(--surface-raised)');
       if(value!=='panels')await contextualPaint(shell,'color',mounted?'var(--board-foreground)':'var(--material-paper-ink)');
       rows.push({route,paint,image:await shell.evaluate(el=>getComputedStyle(el).backgroundImage)});
     }
     evidence.push({value,actual:rows});
   }else if(key==='layout'){
     await ready(page,'/observations');
     const writing=page.locator('[data-material-role="writing-field"]').filter({has:page.locator('[data-ui-owner="EditableText"]')}).first();
     await expect(writing).toBeVisible();
     await expect(writing).toHaveCSS('border-left-width',value==='ruled'?'3px':'1px');
     evidence.push({value,actual:await writing.evaluate(el=>getComputedStyle(el).borderLeftWidth)});
   }else if(key==='steps'){
     await ready(page,'/alexithymia-support');
     const guide=page.getByLabel('Five check-in steps',{exact:true});
     await expect(guide).toHaveAttribute('data-ui-owner','NumberedGuide');
     await expect(guide.locator('li')).toHaveCount(5);
     const marker=guide.locator('li > span').first();
     await expect(marker).toBeVisible();
     const bg=await marker.evaluate(el=>getComputedStyle(el).backgroundColor);
     expect(bg==='rgba(0, 0, 0, 0)').toBe(value==='list');
     evidence.push({value,actual:{bg,labels:await guide.locator('li strong').allTextContents()}});
   }else if(key==='depth'){
     await ready(page,'/needs');
     const shell=page.locator('main[data-ui-owner="PageShell"]');
     const shadow=await contextualPaint(shell,'box-shadow',width<=640?'var(--shadow-tactile-hover)':'var(--sheet-shadow)');
     evidence.push({value,actual:shadow});
   }else if(key==='accent'){
     await ready(page,'/');
     const mark=page.locator('[data-magnet-id="nav-check-in"] [data-ui-owner="FeatureMark"]');
     const actual=await contextualPaint(mark,'background-color','color-mix(in srgb,var(--action) var(--feature-role-share),var(--outline))');
     // The same graphic is present in the physical Feelings instrument.
     const face=page.locator('[data-device-tone="feelings"] [data-ui-owner="FeatureMark"]');
     await expect(face).toBeVisible();
     expect(await mark.evaluate(el=>getComputedStyle(el).maskImage)).toBe(await face.evaluate(el=>getComputedStyle(el).maskImage));
     const deviceInk:Record<string,string>={};
     const housing:Record<string,string>={};
     for(const tone of ['observations','feelings','needs']){
       const device=page.locator('[data-device-tone="'+tone+'"]');
       deviceInk[tone]=await contextualPaint(device.locator('[data-ui-owner="FeatureMark"]'),'background-color','var(--shortcut-'+tone+'-foreground)');
       housing[tone]=await contextualPaint(device,'background-color','var(--shortcut-'+tone+')');
     }
     evidence.push({value,actual:{paint:actual,deviceInk,housing}});
   }else if(key==='chrome'){
     await ready(page,'/needs');
     const chrome=page.locator('meta[name="theme-color"]');
     await expect(chrome).toHaveAttribute('content',String(value));
     evidence.push({value,actual:await chrome.getAttribute('content')});
   }else throw Error('No contextual consumer for '+key);
   await ready(page,'/needs');panel=await editor(page);
 }
 if(key==='steps'){
   const rows=evidence.map(e=>e.actual as {bg:string;labels:string[]});
   expect(rows[0]!.labels).toEqual(rows[1]!.labels);
 }
 if(key==='accent'){
   const rows=evidence.map(e=>e.actual as {paint:string;deviceInk:Record<string,string>;housing:Record<string,string>});
   expect(rows[0]!.paint).not.toBe(rows[1]!.paint);
   expect(rows[0]!.deviceInk.feelings).not.toBe(rows[1]!.deviceInk.feelings);
   expect(rows[0]!.housing).toEqual(rows[1]!.housing);
 }
 expect(new Set(evidence.map(e=>JSON.stringify(e.actual))).size).toBe(c.variants.length);
 await panel.getByRole('button',{name:'Close customizer'}).click();
 }finally{await info.attach('contextual-setting',{body:JSON.stringify({key,width,evidence},null,2),contentType:'application/json'});}
});
