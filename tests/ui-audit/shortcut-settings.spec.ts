import {readFileSync} from 'node:fs';
import type {Locator,Page} from '@playwright/test';
import {expect,test,openCheckInClues} from '../e2e/fixtures';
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
 await panel.getByRole('radio',{name:c.editor.group,exact:true}).check();
 if(c.editor.subgroup)await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:c.editor.subgroup,exact:true}).check();
 await panel.getByLabel(c.editor.label+' source',{exact:true}).selectOption('custom');
 const input=panel.getByLabel(c.editor.label+' hex',{exact:true});
 await input.fill(hex);await expect(input).toHaveValue(hex);
 await input.press('Enter');await expect(input).toHaveValue(hex);
}
async function setArrangement(panel:Locator,arrangement:Arrangement){
 await panel.getByRole('radio',{name:'Doorways',exact:true}).check();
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
type GeometryContract={id:string;variants:number[];widths:number[];targets:GeometryTarget[];metric:'width'|'ratioHeight'|'relativeWidth'|'relativeHeight'|'radius'|'padding'|'font';editor:{key:string;group:string;subgroup:string;label:string}};
const geometryContracts=allContracts.filter(c=>c.id.startsWith('shortcut-geometry-')) as unknown as GeometryContract[];
async function measureGeometry(scope:Locator,target:GeometryTarget,metric:GeometryContract['metric']){
 const items=scope.locator(target.selector);
 await expect(items).toHaveCount(target.count);
 const readings=[];
 for(const item of await items.all()){
   await expect(item).toBeVisible();
   await expect(item.locator('xpath=ancestor-or-self::*[@data-ui-owner="'+target.owner+'"][1]')).toHaveAttribute('data-ui-owner',target.owner);
   const reading=await item.evaluate((el,metric)=>{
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
     }
     return {value,computed:css.getPropertyValue('border-top-left-radius'),pigment:housing?getComputedStyle(housing).backgroundColor:null,width:rect.width,height:rect.height};
   },metric);
   readings.push(reading);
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
    await panel.getByRole('radio',{name:'Doorways',exact:true}).check();
    await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:c.editor.subgroup,exact:true}).check();
    const range=panel.getByRole('slider',{name:c.editor.label,exact:true});
    await range.fill(String(value));await expect(range).toHaveValue(String(value));
    const preview=c.targets.find(t=>t.state==='preview')!;
    evidence.push({target:preview,value,readings:await measureGeometry(panel,preview,c.metric)});
    await panel.getByRole('button',{name:'Close customizer'}).click();
    await ready(page,'/');
    const home=c.targets.find(t=>t.state==='home')!;
    const board=page.getByLabel('Home shortcuts',{exact:true});
    await expect(board).toHaveAttribute('data-ready','true');
    evidence.push({target:home,value,readings:await measureGeometry(board,home,c.metric)});
    const stage=await checkin(page);
    const checkinTarget=c.targets.find(t=>t.state==='checkin')!;
    evidence.push({target:checkinTarget,value,readings:await measureGeometry(stage,checkinTarget,c.metric)});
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
      if(c.metric!=='relativeWidth'&&c.metric!=='relativeHeight'&&c.metric!=='ratioHeight'){
        expect(a.value).toBeCloseTo(c.variants[0]!,0);
        expect(b.value).toBeCloseTo(c.variants[1]!,0);
      }
      if(c.metric==='ratioHeight'||c.metric==='relativeWidth'||c.metric==='relativeHeight'){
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
 await panel.getByLabel('Preset',{exact:true}).selectOption('Refrigerator');
 const evidence:unknown[]=[];
 const sample=(scope:Locator)=>scope.evaluate(el=>{
   const css=getComputedStyle(el);
   return {ink:css.color,background:css.backgroundColor,image:css.backgroundImage,
      edge:css.borderTopWidth,shadow:css.boxShadow};
 });
 const printed=page.getByLabel('Home shortcuts',{exact:true}).locator('[data-home-print="top"]');
 for(const [mount,label] of [['board','Magnet board'],['sheet','Reading sheet'],['canvas','Open desktop']] as const){
   await panel.getByRole('radio',{name:'Doorways',exact:true}).check();
   await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:'Housing',exact:true}).check();
   await panel.getByRole('group',{name:'Home panel',exact:true}).getByRole('radio',{name:label,exact:true}).check();
   const preview=panel.locator('[data-home-mount-preview]');
   await expect(preview).toBeVisible();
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
