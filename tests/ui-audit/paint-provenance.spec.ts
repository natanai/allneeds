import { test, expect } from '../e2e/fixtures';
import { probePaint, assertNoUnauthorizedPaint } from './paintProvenance';
import { captureMatchedPaint, joinOccurrenceCascade } from './matchedPaint';
import type { OccurrenceInventory } from '../e2e/uiAuditCapture';
import { classifyRenderedOwner } from '../e2e/uiAuditCapture';

test('counterfactual provenance detects actual local overrides and restores paint',async({page})=>{
 test.setTimeout(120000);
 await page.setContent(`<style>
 .base {--allneeds-audit-origin:"src/ui/primitives.module.css:1";background:white;color:black;border:1px solid black;font-family:Arial;box-shadow:none}
 .local {--allneeds-audit-origin:"src/features/example/Page.module.css:1";background:red;border-radius:10px;font-family:monospace;box-shadow:0 2px 4px black}
 .wrapper {--allneeds-audit-origin:"src/features/example/Page.module.css:2";--glyph:purple;color:green}
 .base::before {--allneeds-audit-origin:"src/ui/primitives.module.css:2";content:"";color:var(--glyph,black)}
 .local::after {--allneeds-audit-origin:"src/features/example/Page.module.css:3";content:"";background:blue}
 .unmatched {--allneeds-audit-origin:"src/features/example/Page.module.css:4";background:orange}
 </style><div class="wrapper"><button class="base local" data-ui-owner="Action" data-ui-source="src/ui/primitives.tsx:1:1" data-ui-callsite="src/features/example/Page.tsx:3:1" style="outline:2px solid orange">synthetic</button></div>`);
 const target=page.locator('button');
 const before=await target.evaluate(el=>getComputedStyle(el).backgroundColor);
 const report=await probePaint(page,'button',{declarations:true});
 expect(report.unmappedRules).toBe(0);
 expect(report.unreadableSheets).toBe(0);
 expect(report.unstableTargets).toBe(0);
 expect(report.contributions.some(c=>c.selector==='.local'&&c.changes.some(x=>x.property==='background-color'&&x.before==='rgb(255, 0, 0)'))).toBe(true);
 expect(report.contributions.some(c=>c.selector==='.local'&&c.changes.some(x=>x.property==='font-family'))).toBe(true);
 expect(report.contributions.some(c=>c.selector==='.local'&&c.declarationEffects.some(d=>d.property==='font-family'&&d.changes.some(x=>x.property==='font-family')))).toBe(true);
 expect(report.contributions.some(c=>c.selector==='.local'&&c.changes.some(x=>x.property==='box-shadow'))).toBe(true);
 expect(report.contributions.some(c=>c.selector==='.wrapper'&&c.changes.some(x=>x.pseudo==='::before'&&x.property==='color'))).toBe(true);
 expect(report.contributions.some(c=>c.selector==='.wrapper'&&c.declarationEffects.some(d=>d.property==='--glyph'))).toBe(true);
 expect(report.contributions.some(c=>c.selector==='.local::after'&&c.changes.some(x=>x.pseudo==='::after'&&x.property==='background-color'))).toBe(true);
 expect(report.contributions.some(c=>c.kind==='inline'&&c.changes.some(x=>x.property==='outline-color'))).toBe(true);
 expect(report.contributions.some(c=>c.selector==='.unmatched')).toBe(false);
 expect(()=>assertNoUnauthorizedPaint(report)).toThrow();
 expect(await target.evaluate(el=>getComputedStyle(el).backgroundColor)).toBe(before);
 await page.setContent('<style>button{--allneeds-audit-origin:"src/ui/primitives.module.css:1";color:black;background:white}</style><button>synthetic</button>');
 const clean=await probePaint(page,'button');
 expect(()=>assertNoUnauthorizedPaint(clean)).not.toThrow();
});

test('live app provenance pilot records actual feature paint contributions',async({page},info)=>{
 test.setTimeout(300000);
 test.skip(process.env.ALLNEEDS_UI_AUDIT!=='1','Requires audit build with CSS origin markers');
 await page.setViewportSize({width:390,height:844});
 for(const route of ['/observations','/feelings/emotions-wheel','/']){
  await page.goto(route);
  await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
  await expect(page.locator('#app-boot')).toBeHidden();
  await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
  if(route==='/'){
   const board=page.getByLabel('Primary navigation magnets');
   await expect(board).toHaveAttribute('data-ready','true',{timeout:20000});
   await board.getByRole('button',{name:'Open menu',exact:true}).click({timeout:15000});
   await expect(page.getByRole('dialog',{name:'allneeds.app menu'})).toBeVisible();
  }
  const report=await probePaint(page,route==='/'?'[role="dialog"] [data-ui-owner], [role="dialog"] h1, [role="dialog"] h2':'main [data-ui-owner], main h1, main h2');
  expect(report.targetCount).toBeGreaterThan(0);
  expect(report.sharedRules).toBeGreaterThan(0);
  expect(report.rulesExamined).toBeGreaterThan(0);
  expect(report.contributions.length).toBeGreaterThan(0);
  expect(report.unstableTargets).toBe(0);
  await info.attach('paint-provenance-'+route.replaceAll('/','-'),{body:JSON.stringify(report,null,2),contentType:'application/json'});
 }
});

test('boot paint is attributable before the runtime app mounts',async({page},info)=>{
 test.setTimeout(120000);
 test.skip(process.env.ALLNEEDS_UI_AUDIT!=='1','Requires audit build');
 // Keep prepaint and CSS loaded, but abort the application module. The
 // HTML boot screen is real, not a mock or an already-hidden React state.
 await page.route(/\/assets\/(?:index|main)-[^/]+\.js$/,route=>route.abort());
 await page.goto('/');
 await expect(page.locator('#app-boot')).toBeVisible();
 await expect(page.locator('html')).toHaveAttribute('data-app-state','loading');
 const report=await probePaint(page,'#app-boot,#app-boot *',{declarations:true});
 expect(report.targetCount).toBeGreaterThan(1);
 expect(report.contributions.some(c=>c.origin?.startsWith('index.html:'))).toBe(true);
 await info.attach('boot-paint-provenance',{body:JSON.stringify(report,null,2),contentType:'application/json'});
});

test('browser matched declarations retain same-value overrides and shared owner internals',async({page,browserName})=>{
 test.skip(browserName!=='chromium','CDP is Chromium-only');
 await page.setContent('<style>'+
 '.base{--allneeds-audit-origin:"src/ui/primitives.module.css:1";color:black;background:white}'+
 '.local{--allneeds-audit-origin:"src/features/example/Page.module.css:1";background:white !important}'+
 '.parent{--allneeds-audit-origin:"src/features/example/Page.module.css:2";--ink:purple}'+
 '.base::before{--allneeds-audit-origin:"src/ui/primitives.module.css:2";content:"";color:var(--ink)}'+
 '@media (min-width:10000px){.local{--allneeds-audit-origin:"src/features/example/Page.module.css:3";background:red}}'+
 '</style><div class="parent"><button class="base local" data-ui-owner="Action" data-ui-source="src/ui/primitives.tsx:1:1" data-ui-callsite="src/features/example/Page.tsx:3:1" style="outline:2px solid orange">synthetic</button><svg><circle fill="blue" r="4"/></svg></div>');
 const causal=await probePaint(page,'button');
 // Identical output is invisible to removal, even for an important local override.
 expect(causal.contributions.some(c=>c.selector==='.local')).toBe(false);
 const report=await captureMatchedPaint(page,'button,circle');
 expect(report.status).toBe('captured');
 expect(report.totalTargets).toBe(2);
 expect(report.omittedTargets).toBe(0);
 const button=report.targets[0],circle=report.targets[1];
 expect(button.computed['background-color']).toBe('rgb(255, 255, 255)');
 expect(button.entries.some(e=>e.origin==='local'&&e.selector==='.local'&&e.declarations.some(p=>p.name==='background'&&p.important))).toBe(true);
 expect(button.entries.some(e=>e.origin==='shared'&&e.selector==='.base')).toBe(true);
 expect(button.entries.some(e=>e.scope==='pseudo'&&e.origin==='shared'&&e.pseudo==='before')).toBe(true);
 expect(button.entries.some(e=>e.scope==='inherited'&&e.selector==='.parent'&&e.declarations.some(p=>p.name==='--ink'))).toBe(true);
 expect(button.entries.some(e=>e.kind==='inline'&&e.origin==='local')).toBe(true);
 expect(button.entries.some(e=>e.source==='src/features/example/Page.module.css:3')).toBe(false);
 expect(circle.entries.some(e=>e.kind==='attribute'&&e.declarations.some(p=>p.name==='fill'))).toBe(true);
 const truncated=await captureMatchedPaint(page,'button,circle',{maxTargets:1});
 expect(truncated.omittedTargets).toBe(1);
 expect(truncated.targets).toHaveLength(1);
});

test('matched paint live pilot exposes shared and local declarations',async({page,browserName},info)=>{
 test.skip(browserName!=='chromium'||process.env.ALLNEEDS_UI_AUDIT!=='1','Requires Chromium audit build');
 await page.setViewportSize({width:390,height:844});
 await page.goto('/observations');
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 const report=await captureMatchedPaint(page,'main [data-ui-owner], main h1, main h2');
 expect(report.status).toBe('captured');
 expect(report.targets.length).toBeGreaterThan(0);
 expect(report.targets.some(t=>t.entries.some(e=>e.origin==='shared'))).toBe(true);
 expect(report.targets.some(t=>t.entries.some(e=>e.origin==='local'))).toBe(true);
 await info.attach('matched-paint-observations',{body:JSON.stringify(report,null,2),contentType:'application/json'});
});

test('priority-preserving paint perturbation distinguishes same-value winning and losing declarations',async({page})=>{
 await page.setContent('<style>'+
 '.base{--allneeds-audit-origin:"src/ui/primitives.module.css:1";background-color:white;color:black}'+
 '.winning{--allneeds-audit-origin:"src/features/example/Page.module.css:1";background-color:white !important}'+
 '.losing{--allneeds-audit-origin:"src/features/example/Page.module.css:2";background-color:white}'+
 '.variable{--allneeds-audit-origin:"src/features/example/Page.module.css:3";color:var(--shared-ink,black)}'+
 '</style><button class="base winning losing variable">synthetic</button>');
 const report=await probePaint(page,'button',{perturbDirectPaint:true});
 expect(report.contributions.some(c=>c.selector==='.winning')).toBe(false);
 expect(report.perturbationRequested).toBe(true);
 const winning=report.perturbations.find(p=>p.selector==='.winning'&&p.property==='background-color');
 expect(winning).toBeDefined();
 expect(winning?.priority).toBe('important');
 expect(winning?.removalEffects).toEqual([]);
 expect(winning?.alternatives.every(a=>a.changes.some(x=>x.property==='background-color'))).toBe(true);
 expect(report.perturbations.some(p=>p.selector==='.losing')).toBe(false);
 expect(report.perturbations.some(p=>p.selector==='.variable')).toBe(false);
 expect(report.perturbationSkipped).toBeGreaterThan(0);
 expect(report.unstableTargets).toBe(0);
 expect(()=>assertNoUnauthorizedPaint(report)).toThrow();
 expect(await page.locator('button').evaluate(el=>getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)');
});

test('shared owner internals are auditable and repeated occurrences remain distinguishable',async({page})=>{
 await page.setContent('<style>'+
 '.canonical{--allneeds-audit-origin:"src/ui/primitives.module.css:1";color:rgb(9, 80, 110)}'+
 '.canonical.special{--allneeds-audit-origin:"src/ui/primitives.module.css:2";color:red}'+
 '</style><main data-page-material="paper"><button class="canonical" data-ui-owner="Action" data-ui-role="word" data-ui-source="src/ui/primitives.tsx:1:1">first</button><button class="canonical special" data-ui-owner="Action" data-ui-role="word" data-ui-source="src/ui/primitives.tsx:1:1" style="opacity:.7">second</button></main>');
 const localOnly=await probePaint(page,'button');
 expect(localOnly.sharedScopeRequested).toBe(false);
 expect(localOnly.sharedRulesProbed).toBe(0);
 expect(localOnly.contributions).toEqual([]);
 const complete=await probePaint(page,'button',{includeShared:true,declarations:true,perturbDirectPaint:true});
 expect(complete.sharedScopeRequested).toBe(true);
 expect(complete.sharedRulesProbed).toBe(2);
 expect(complete.contributions.some(c=>c.ownership==='shared'&&c.selector==='.canonical.special'&&c.changes.some(x=>x.targetOrdinal===1&&x.pageMaterial==='paper'&&x.role==='word'))).toBe(true);
 expect(complete.contributions.some(c=>c.ownership==='shared'&&c.kind==='inline'&&c.changes.some(x=>x.targetOrdinal===1&&x.property==='opacity'))).toBe(true);
 const first=complete.contributions.flatMap(c=>c.changes).find(x=>x.targetOrdinal===0);
 const second=complete.contributions.flatMap(c=>c.changes).find(x=>x.targetOrdinal===1);
 expect(first?.domPath).toBeTruthy();
 expect(second?.domPath).toBeTruthy();
 expect(first?.domPath).not.toBe(second?.domPath);
 expect(complete.unstableTargets).toBe(0);
 // Shared provenance is evidence, not an automatic exception or a pass.
 expect(()=>assertNoUnauthorizedPaint(complete)).toThrow();
});

test('shared and feature paint both traced on the real Observation editor',async({page},info)=>{
 test.skip(process.env.ALLNEEDS_UI_AUDIT!=='1','Requires audit build');
 test.setTimeout(120000);
 await page.setViewportSize({width:390,height:844});
 await page.goto('/observations');
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 const editor=page.getByRole('textbox',{name:'What did you notice?'});
 await expect(editor).toBeVisible();
 const report=await probePaint(page,'[data-ui-owner="EditableText"],[data-material-role="writing-field"]',{includeShared:true,declarations:true});
 expect(report.targetCount).toBeGreaterThan(0);
 expect(report.sharedRulesProbed).toBeGreaterThan(0);
 expect(report.contributions.some(c=>c.ownership==='shared')).toBe(true);
 expect(report.unstableTargets).toBe(0);
 await info.attach('observation-shared-and-local-paint',{body:JSON.stringify(report,null,2),contentType:'application/json'});
});

test('matched declaration protocol limitations are explicit outside Chromium',async({page,browserName})=>{
 test.skip(browserName==='chromium','Unsupported-protocol assertion is for other engines');
 await page.setContent('<button>synthetic</button>');
 const report=await captureMatchedPaint(page,'button');
 expect(report.status).toBe('unsupported');
 expect(report.reason).toContain('Chromium CDP');
 expect(report.totalTargets).toBeNull();
});

test('stable rendered inventory preserves every occurrence, context and generated paint',async({page},info)=>{
 test.skip(process.env.ALLNEEDS_UI_AUDIT!=='1','Requires audit capture fixture');
 await page.goto('/observations');
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 const result=await page.evaluate(async()=>{
   const fixture=document.createElement('section');
   fixture.setAttribute('data-ui-owner','SyntheticInventoryOwner');
   fixture.setAttribute('data-page-material','paper');
   fixture.innerHTML='<style>.audit-occurrence{color:rgb(17,113,231)}.audit-occurrence::before{content:"synthetic";color:rgb(237,67,119)}</style><button class="audit-occurrence" data-ui-owner="Action" data-ui-role="word">synthetic first</button><button class="audit-occurrence" data-ui-owner="Action" data-ui-role="word">synthetic second</button><span hidden>synthetic hidden</span><input placeholder="synthetic placeholder"/>';
   document.body.append(fixture);
   const buttons=fixture.querySelectorAll('button');
   (buttons[1] as HTMLElement).focus();
   const flush=(window as Window&{__flushUiAudit?:(scenario:string)=>Promise<any>}).__flushUiAudit;
   if(!flush)throw Error('Missing rendered occurrence inventory');
   try{
     const inventory=await flush('synthetic-occurrence-inventory');
     return {inventory,expectedCount:2+document.body.querySelectorAll('*').length};
   }finally{fixture.remove();}
 });
 const {inventory,expectedCount}=result;
 expect(inventory.schemaVersion).toBe(1);
 expect(inventory.elementCount).toBe(expectedCount);
 expect(inventory.occurrences).toHaveLength(expectedCount);
 expect(inventory.pseudoReadFailures).toBe(0);
 const parent=inventory.occurrences.find((r:any)=>r.owner==='SyntheticInventoryOwner');
 expect(parent).toBeDefined();
 const children=inventory.occurrences.filter((r:any)=>r.parent===parent.ordinal);
 const buttons=children.filter((r:any)=>r.owner==='Action');
 expect(buttons).toHaveLength(2);
 expect(buttons[0].ordinal).not.toBe(buttons[1].ordinal);
 expect(buttons.every((r:any)=>r.pageFrame===parent.ordinal&&r.uiRole==='word')).toBe(true);
 expect(buttons[1].focused).toBe(true);
 expect(buttons[0].focused).toBe(false);
 expect(buttons.every((r:any)=>r.pseudos.some((p:any)=>p.pseudo==='::before'&&p.contentPresent))).toBe(true);
 expect(children.some((r:any)=>r.tag==='span'&&!r.rendered&&r.style===null)).toBe(true);
 expect(children.some((r:any)=>r.tag==='input'&&r.pseudos.some((p:any)=>p.pseudo==='::placeholder'))).toBe(true);
 const colorIndex=inventory.paintProperties.indexOf('color');
 expect(inventory.styles[buttons[0].style][colorIndex]).toBe('rgb(17, 113, 231)');
 const before=buttons[0].pseudos.find((p:any)=>p.pseudo==='::before');
 expect(inventory.styles[before.style][colorIndex]).toBe('rgb(237, 67, 119)');
 expect(JSON.stringify(inventory)).not.toContain('synthetic first');
 await info.attach('rendered-occurrence-inventory-summary',{body:JSON.stringify({elementCount:inventory.elementCount,visibleCount:inventory.visibleCount,pseudoCount:inventory.pseudoCount,uniqueStyles:inventory.styles.length},null,2),contentType:'application/json'});
});

test('real dynamic surfaces and router magnets carry producing-function provenance',async({page},info)=>{
 test.skip(process.env.ALLNEEDS_UI_AUDIT!=='1','Requires instrumented build');
 await page.goto('/needs');
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 const frame=page.locator('main [data-ui-owner="PageFrame"]').last();
 await expect(frame).toHaveAttribute('data-ui-renderer','PageFrame');
 await expect(frame).toHaveAttribute('data-ui-trace-kind','react-element-factory');
 await expect(frame).toHaveAttribute('data-ui-source',/^src\/ui\/PageFrame\.tsx:\d+:\d+$/);
 const nav=page.getByLabel('Primary navigation magnets');
 await expect(nav).toHaveAttribute('data-ready','true');
 const magnet=nav.locator('[data-magnet-id="nav-needs"]');
 await expect(magnet).toHaveAttribute('data-ui-owner','MagnetBoard');
 await expect(magnet).toHaveAttribute('data-ui-renderer','MagnetBoard');
 await expect(magnet).toHaveAttribute('data-ui-trace-kind','router-link');
 await expect(magnet).toHaveAttribute('data-ui-source',/^src\/components\/magnets\/MagnetBoard\.tsx:\d+:\d+$/);
 await nav.getByRole('button',{name:'Open menu',exact:true}).click();
 const menu=page.getByRole('dialog',{name:'allneeds.app menu'});
 await expect(menu).toBeVisible();
 const title=menu.getByRole('heading',{name:'Menu',exact:true});
 await expect(title).toHaveAttribute('data-ui-renderer','SectionHeading');
 await expect(title).toHaveAttribute('data-ui-trace-kind','marked-dynamic-jsx');
 // The stable capture records producing source alongside the owner's claim.
 await page.evaluate(async()=>{
   const flush=(window as Window&{__flushUiAudit?:(scenario:string)=>Promise<unknown>}).__flushUiAudit;
   if(!flush)throw Error('Missing audit fixture');
   await flush('real-renderer-trace');
 });
});

test('ownership labels cannot certify the wrong renderer or untraced dynamic marker',()=>{
 const actual={owner:'Action',source:'src/ui/primitives.tsx:10:1',renderer:'Action',traceKind:'native-jsx'};
 expect(classifyRenderedOwner(actual)).toBe('traced-owner');
 expect(classifyRenderedOwner({...actual,source:'src/features/example/Page.tsx:3:1'})).toBe('marker-on-unregistered-source');
 expect(classifyRenderedOwner({...actual,renderer:'Field'})).toBe('marker-renderer-mismatch');
 expect(classifyRenderedOwner({...actual,source:null})).toBe('untraced-marker');
 expect(classifyRenderedOwner({...actual,traceKind:'marked-dynamic-jsx'})).toBe('dynamic-marker-review');
 expect(classifyRenderedOwner({...actual,owner:null})).toBe('shared-internal');
});

for(const width of [390,1280])test('every rendered home and menu occurrence joins actual matched CSS at '+width+'px',async({page,browserName},info)=>{
 test.skip(browserName!=='chromium'||process.env.ALLNEEDS_UI_AUDIT!=='1','Full matched-style protocol requires Chromium audit build; portable proof remains separate');
 test.setTimeout(240000);
 await page.setViewportSize({width,height:844});await page.emulateMedia({reducedMotion:'reduce'});
 await page.goto('/');
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 const nav=page.getByLabel('Primary navigation magnets');
 await expect(nav).toHaveAttribute('data-ready','true');
 await expect(page.getByLabel('Home shortcuts',{exact:true})).toHaveAttribute('data-ready','true');
 for(const state of ['home','menu']){
   if(state==='menu'){
     const trigger=nav.getByRole('button',{name:'Open menu',exact:true});
     await trigger.focus();await trigger.press('Enter');
     await expect(page.getByRole('dialog',{name:'allneeds.app menu'})).toBeVisible();
   }
   const inventory=await page.evaluate(async state=>{
     await document.fonts.ready;
     const flush=(window as Window&{__flushUiAudit?:(scenario:string)=>Promise<OccurrenceInventory|undefined>}).__flushUiAudit;
     if(!flush)throw Error('Missing occurrence fixture');
     return flush('cascade-crosswalk-'+state);
   },state);
   if(!inventory)throw Error('No stable occurrence inventory');
   const report=await captureMatchedPaint(page,'html,body,body *',{maxTargets:inventory.elementCount});
   const join=joinOccurrenceCascade(inventory,report);
   await info.attach('full-cascade-'+state,{body:JSON.stringify({join,report},null,2),contentType:'application/json'});
   expect(join.status).toBe('joined');
   expect(join.missing).toEqual([]);
   expect(join.extra).toEqual([]);
   expect(join.identityMismatches).toEqual([]);
   expect(join.omittedTargets).toBe(0);
   expect(join.rows).toHaveLength(inventory.elementCount);
   expect(report.targets.some(t=>t.entries.some(e=>e.origin==='shared'))).toBe(true);
   // A negative fixture proves that a same-looking omitted occurrence
   // cannot be mistaken for a complete cascade report.
   const incomplete=joinOccurrenceCascade(inventory,{...report,targets:report.targets.slice(1),omittedTargets:1});
   expect(incomplete.status).toBe('incomplete');
   expect(incomplete.missing).toHaveLength(1);
 }
});
