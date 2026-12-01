import { readFileSync } from 'node:fs';
import type { Locator,Page } from '@playwright/test';
import { test,expect,revealWordControl,seedReviewedSharedFeed } from '../e2e/fixtures';
import { pageMaterials,pageKeys,pageAppearance,housingKey } from '../../src/features/customizer/pageAppearance';
import { controlGroups,letteringTargets,shortcutTargets,appearanceChoices,appearanceRanges,appearanceColors,isRange,isColor,type AppearanceKey,type AppearanceOptions } from '../../src/features/customizer/appearanceOptions';
import { themePresets } from '../../src/features/customizer/themePresets';

const manifest=JSON.parse(readFileSync('docs/canonical-ui-state-matrix.json','utf8')) as {
 presets:string[];viewports:{width:number;height:number}[];states:{id:string;route:string;description:string;implementation:'scenario'|'pending';appliesToWidths?:number[]}[]
};
const selected=process.env.ALLNEEDS_UI_AUDIT_PRESET?manifest.presets.filter(p=>p===process.env.ALLNEEDS_UI_AUDIT_PRESET):manifest.presets;
if(!selected.length)throw new Error('Unknown audit preset');
const expected=manifest.states.filter(s=>s.implementation==='scenario');
const pending=manifest.states.filter(s=>s.implementation==='pending');
// Independent route/workflow groups prevent one broken locator or genuine
// regression from suppressing all unrelated scenario evidence in the matrix.
const groups=[
 {id:'home',prefixes:['home.']},
 {id:'customizer',prefixes:['customizer.']},
 {id:'customizer-targets',prefixes:['customizer-targets.']},
 {id:'customizer-pages',prefixes:['customizer-pages.']},
 {id:'customizer-presets',prefixes:['customizer-presets.']},
 {id:'menu',prefixes:['menu.']},
 {id:'observations',prefixes:['observations.']},
 {id:'wheel',prefixes:['wheel.']},
 {id:'checkin',prefixes:['checkin.']},
 {id:'journal',prefixes:['history.','journal.']},
 {id:'inventory',prefixes:['inventory.']},
 {id:'feed',prefixes:['feed.']},
 {id:'missing',prefixes:['route.']},
 {id:'bodycues',prefixes:['bodycues.']},
 {id:'strategy',prefixes:['strategy.']},
 ...Object.keys(pageMaterials).map(material=>({id:'checkin-material-'+material,prefixes:['checkin-material.'+material+'.']})),
] as const;
for(const state of expected){
 if(state.appliesToWidths&&(!state.appliesToWidths.length||new Set(state.appliesToWidths).size!==state.appliesToWidths.length||state.appliesToWidths.some(width=>!manifest.viewports.some(v=>v.width===width))))throw new Error('Invalid viewport applicability: '+state.id);
 const owners=groups.filter(g=>g.prefixes.some(prefix=>state.id.startsWith(prefix)));
 if(owners.length!==1)throw new Error('Scenario must belong to exactly one workflow: '+state.id);
}

async function visit(page:Page,route:string){
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 await expect(page.getByLabel('Primary navigation magnets').and(page.locator('[data-ready="true"]'))).toBeVisible();
 await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
 await page.evaluate(async()=>{await document.fonts.ready;});
}
for(const preset of selected)for(const viewport of manifest.viewports)for(const group of groups)test('explicit state inventory / '+preset+' / '+viewport.width+' / '+group.id,async({page,browserName},info)=>{
 test.setTimeout(240000);
 page.setDefaultTimeout(20000);
 const groupStates=expected.filter(s=>group.prefixes.some(prefix=>s.id.startsWith(prefix)));
 const groupExpected=groupStates.filter(s=>!s.appliesToWidths||s.appliesToWidths.includes(viewport.width));
 const notApplicable=groupStates.filter(s=>!groupExpected.includes(s)).map(s=>s.id);
 test.skip(process.env.ALLNEEDS_UI_AUDIT!=='1','Requires audit build');
 await page.setViewportSize(viewport);
 await page.emulateMedia({reducedMotion:'reduce'});
 const reached=new Set<string>();
 const nav=page.getByLabel('Primary navigation magnets');
 const capture=async(id:string,target:Locator)=>{
   const state=groupExpected.find(s=>s.id===id);
   if(!state||reached.has(id))throw new Error('Unexpected or repeated scenario '+id);
   await expect(target).toBeVisible();
   expect(new URL(page.url()).pathname).toBe(state.route);
   await target.scrollIntoViewIfNeeded();
   await page.evaluate(async id=>{
     const flush=(window as Window&{__flushUiAudit?:(scenario?:string)=>Promise<void>}).__flushUiAudit;
     if(!flush)throw new Error('Audit capture unavailable');
     await flush(id);
   },id);
   await page.screenshot({path:info.outputPath(id+'.png')});
   reached.add(id);
 };
 try{
   await visit(page,'/');
   await nav.getByRole('button',{name:'Customizer',exact:true}).click();
   let panel=page.getByRole('dialog',{name:'Customizer'});
   await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
   // Every workflow starts from an independent browser context and selects
   // its preset using the actual editor; do not seed a second theme model.
   if(group.id==='customizer'){
     await capture('customizer.context',panel.getByRole('region',{name:'This page'}));
     await panel.getByText('Advanced',{exact:true}).click();
     await capture('customizer.advanced',panel.getByRole('group',{name:'Edit appearance',exact:true}));
   }
   if(group.id.startsWith('customizer-')){
     const recipe=themePresets.find(candidate=>candidate.name===preset);
     if(!recipe)throw Error('Unknown built-in recipe '+preset);
     await panel.getByText('Advanced',{exact:true}).click();
     const targetPicker=panel.getByRole('group',{name:'Edit appearance',exact:true});
     const choose=async(name:string)=>{
       await targetPicker.getByRole('radio',{name,exact:true}).check();
       await expect(targetPicker.getByRole('radio',{name,exact:true})).toBeChecked();
     };
     // Verify actual rendered controls against the serialized recipe, rather
     // than treating the presence of a heading or group as editor coverage.
     const verifyControl=async(key:AppearanceKey,scope:Locator=panel):Promise<Locator>=>{
       const value=recipe.options[key];
       if(isRange(key)){
         const slider=scope.getByRole('slider',{name:appearanceRanges[key][0],exact:true});
         if(key==='depth'&&recipe.options.surfaces!=='panels'){await expect(slider).toHaveCount(0);return targetPicker;}
         await expect(slider).toBeVisible();await expect(slider).toHaveValue(String(value));return slider;
       }
       if(isColor(key)){
         const label=appearanceColors[key][0];
         const select=scope.getByLabel(label+' source',{exact:true});
         await expect(select).toBeVisible();
         await expect(select).toHaveValue(String(value).startsWith('#')?'custom':String(value));
         if(String(value).startsWith('#'))await expect(scope.getByLabel(label+' hex',{exact:true})).toHaveValue(String(value));
         return select;
       }
       const [label,choices]=appearanceChoices[key];
       if(Object.keys(choices).length<4){
         const choice=scope.getByRole('group',{name:label,exact:true});
         await expect(choice).toBeVisible();
         await expect(choice.locator('input:checked')).toHaveValue(String(value));
         return choice;
       }
       const select=scope.getByRole('combobox',{name:label,exact:true});
       await expect(select).toBeVisible();await expect(select).toHaveValue(String(value));return select;
     };
     const verifyControls=async(keys:readonly AppearanceKey[])=>{
       let target=targetPicker;
       for(const key of keys)target=await verifyControl(key);
       return target;
     };
     if(group.id==='customizer-targets'){
       for(const section of ['Board','Paper','Materials','Layout','Windows'] as const){
         await choose(section);
         const target=await verifyControls(controlGroups[section]);
         if(section==='Board'){
           const preview=panel.getByRole('img',{name:'Board finish preview',exact:true});
           await expect(preview).toHaveAttribute('data-ui-owner','MagnetBoardSample');
           await capture('customizer-targets.board-preview',preview);
         }
         if(section==='Materials'){
           const preview=panel.getByRole('group',{name:'Shared material preview',exact:true});
           if(recipe.options.surfaces==='panels'){
             await expect(preview).toHaveCount(0);
             await expect(panel.getByText('Shared page materials are available in Layout. Home instrument settings remain editable here.',{exact:true})).toBeVisible();
           }else{
             await expect(preview).toHaveAttribute('data-ui-owner','MagnetBoardSample');
             await expect(preview.locator('[data-material-role="readout"]')).toBeVisible();
           }
         }
         await capture('customizer-targets.'+section.toLowerCase(),target);
       }
       await choose('Doorways');
       for(const [target,keys] of Object.entries(shortcutTargets)){
         await panel.getByRole('group',{name:'Edit shortcut',exact:true}).getByRole('radio',{name:target,exact:true}).check();
         await capture('customizer-targets.doorways-'+target.toLowerCase(),await verifyControls(keys));
       }
       await choose('Lettering');
       for(const [target,keys] of Object.entries(letteringTargets)){
         await panel.getByRole('group',{name:'Lettering for',exact:true}).getByRole('radio',{name:target,exact:true}).check();
         await capture('customizer-targets.lettering-'+target.toLowerCase(),await verifyControls(keys));
       }
       await choose('Magnets');
       await verifyControls(['shape','stock','saturation','backing','accent']);
       const art=panel.getByRole('group',{name:'Artwork for',exact:true});
       for(const target of ['Feelings','Needs']){
         await art.getByRole('radio',{name:target,exact:true}).check();
         await capture('customizer-targets.artwork-'+target.toLowerCase(),await verifyControls(target==='Feelings'?['artwork','feelingInk']:['needInk']));
       }
     }
     if(group.id==='customizer-pages'){
       await choose('Pages');
       const pages=panel.getByRole('region',{name:'All page materials'});
       const selector=pages.getByLabel('Page to customize',{exact:true});
       for(const key of pageKeys){
         await selector.selectOption(key);
         await expect(pages.getByLabel(pageAppearance[key].label+' material',{exact:true})).toHaveValue(recipe.options[key]);
         await capture('customizer-pages.'+key,await verifyControl(housingKey(key),pages));
       }
     }
     if(group.id==='customizer-presets'){
       await choose('Board');
       const tint=panel.getByRole('slider',{name:'Board tint',exact:true});
       const customTint=recipe.options.tint===13.5?14.5:13.5;
       await tint.fill(String(customTint));await expect(tint).toHaveValue(String(customTint));
       const name=panel.getByRole('textbox',{name:'Preset name',exact:true});
       const save=panel.getByRole('button',{name:'Save preset',exact:true});
       await expect(save).toBeDisabled();
       await name.fill(preset);await save.click();
       await capture('customizer-presets.name-conflict',panel.getByText('Choose a name other than a built-in preset.',{exact:true}));
       const savedName='Synthetic audit recipe';
       await name.fill(savedName);await save.click();
       await capture('customizer-presets.saved',panel.getByText('Saved “'+savedName+'”.',{exact:true}));
       await expect(panel.getByLabel('Preset',{exact:true})).toHaveValue(savedName);
       await panel.getByLabel('Preset',{exact:true}).selectOption(preset);
       await panel.getByLabel('Preset',{exact:true}).selectOption(savedName);
       await expect(tint).toHaveValue(String(customTint));
       await panel.getByRole('button',{name:'Close customizer'}).click();
       await visit(page,'/');
       await nav.getByRole('button',{name:'Customizer',exact:true}).click();
       await expect(panel.getByLabel('Preset',{exact:true})).toHaveValue(savedName);
       await panel.getByText('Advanced',{exact:true}).click();
       await expect(tint).toHaveValue(String(customTint));
       await capture('customizer-presets.reloaded',tint);
     }
   }
   await panel.getByRole('button',{name:'Close customizer'}).click();
   if(group.id==='home'){
     const board=page.getByLabel('Home shortcuts',{exact:true});
     await expect(board).toHaveAttribute('data-ready','true');
     await expect(board.locator('[data-home-part="device"]')).toHaveCount(3);
     await expect(board.locator('[data-home-part="caption"]')).toHaveCount(3);
     await expect(board.getByRole('switch')).toHaveCount(0);
     const device=board.getByRole('link',{name:'Feelings',exact:true});
     const caption=board.getByRole('link',{name:'Feelings word magnet',exact:true});
     const positions=()=>board.locator('[data-home-part]').evaluateAll(els=>els.map(el=>({id:el.getAttribute('data-magnet-id'),x:parseFloat((el as HTMLElement).style.getPropertyValue('--magnet-x')),y:parseFloat((el as HTMLElement).style.getPropertyValue('--magnet-y'))})));
     const printing=()=>board.locator('[data-home-print]').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect(),parent=el.parentElement!.getBoundingClientRect();return {x:r.x-parent.x,y:r.y-parent.y};}));
     const initial=await positions(),printed=await printing();
     const find=(rows:Awaited<ReturnType<typeof positions>>,id:string)=>rows.find(row=>row.id===id)!;
     const noCollision=async()=>{
       const boxes=await board.locator('[data-home-part="device"]').evaluateAll(els=>els.map(el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};}));
       for(let i=0;i<boxes.length;i++)for(let j=i+1;j<boxes.length;j++){
         const a=boxes[i]!,b=boxes[j]!;
         expect(Math.min(a.right,b.right)-Math.max(a.left,b.left)>.5&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>.5).toBe(false);
       }
     };
     await noCollision();
     await capture('home.packed',board);
     await device.focus();await page.keyboard.press('Tab');
     await expect(caption).toBeFocused();
     await capture('home.caption-focus',caption);
     const captionBox=await caption.boundingBox();if(!captionBox)throw Error('Missing caption geometry');
     await page.mouse.move(captionBox.x+captionBox.width/2,captionBox.y+captionBox.height/2);
     await page.mouse.down();
     try{
       await page.mouse.move(captionBox.x+captionBox.width/2,captionBox.y+captionBox.height/2+22,{steps:8});
       await expect(caption).toHaveAttribute('data-dragging','true');
       await expect(device).toHaveAttribute('data-pressed','false');
       const moved=await positions();
       expect(find(moved,'home-caption-feelings').y).toBeGreaterThan(find(initial,'home-caption-feelings').y+5);
       expect(find(moved,'home-device-feelings')).toEqual(find(initial,'home-device-feelings'));
       await capture('home.caption-dragged',caption);
     }finally{await page.mouse.up();}
     await expect(page).toHaveURL(/\/$/);
     await expect(caption).not.toHaveAttribute('data-dragging','true');
     await device.scrollIntoViewIfNeeded();
     const box=await device.boundingBox();if(!box)throw Error('Missing device geometry');
     await page.mouse.move(box.x+box.width/2,box.y+box.height/2);
     await page.mouse.down();
     try{
       await expect(device).toHaveAttribute('data-pressed','true');
       await expect(caption).not.toHaveAttribute('data-pressed','true');
       await capture('home.instrument-pressed',device);
       await page.mouse.move(box.x+box.width/2,box.y+box.height/2-24,{steps:8});
       await expect(device).toHaveAttribute('data-dragging','true');
       await expect(device).toHaveAttribute('data-pressed','false');
       expect(find(await positions(),'home-device-feelings').y).toBeLessThan(find(initial,'home-device-feelings').y-5);
       await noCollision();
       await capture('home.instrument-dragged',device);
     }finally{await page.mouse.up();}
     await expect(page).toHaveURL(/\/$/);
     await noCollision();
     expect(await printing()).toEqual(printed);
     await board.getByRole('link',{name:'Needs',exact:true}).press('Enter');
     await expect(page).toHaveURL(/\/needs$/);
     await page.goBack();
     await expect(board).toHaveAttribute('data-ready','true');
     await expect.poll(positions).toEqual(initial);
     await capture('home.reset-on-return',board);
   }
   if(group.id==='menu'){
   await nav.getByRole('button',{name:'Open menu',exact:true}).click();
   const menu=page.getByRole('dialog',{name:'allneeds.app menu'});
   await capture('menu.root',menu.getByRole('heading',{name:'Menu',exact:true}));
   await menu.getByRole('button',{name:/Account & data/}).click();
   await capture('menu.account',menu.getByRole('heading',{name:'Account & data',exact:true}));
   await menu.getByRole('button',{name:'Close menu'}).click();

   }
   if(group.id==='observations'){
   await visit(page,'/observations');
   const editor=page.getByRole('textbox',{name:'What did you notice?'});
   await expect(editor).toBeEmpty();
   await expect(page.getByRole('button',{name:'Explore possible feelings and needs'})).toBeDisabled();
   await capture('observations.blank',editor);
   const slots=page.getByRole('list',{name:'Observation slots'});
   for(const [key,label] of [['when','When?'],['where','Where or with whom?'],['seen','What did you see or hear?'],['number','Number or exact words']]){
     await slots.getByRole('button',{name:'About '+label,exact:true}).click();
     const help=page.getByRole('dialog',{name:label,exact:true});
     await capture('observations.help-'+key,help);
     await help.getByRole('button',{name:'Close '+label,exact:true}).click();
   }
   await editor.fill('My partner is confusing and sometimes just won’t talk to me.');
   await page.getByRole('button',{name:/^Notes/}).click();
   const ledger=page.getByRole('complementary',{name:'Observation text notes'});
   await expect(ledger).toContainText('“sometimes”');
   await expect(ledger.locator('[data-ui-owner="PrintedRow"]').first()).toBeVisible();
   await capture('observations.notes-ledger',ledger);
   await ledger.getByRole('button',{name:'Close text notes'}).click();
   await expect(ledger).toHaveCount(0);
   await editor.evaluate(element=>{
     const text=element.firstChild;
     if(!text)throw Error('Missing synthetic text');
     const offset=(element.textContent??'').indexOf('sometimes')+'sometimes'.length;
     const range=document.createRange();
     range.setStart(text,offset);
     range.collapse(true);
     const selection=window.getSelection();
     selection?.removeAllRanges();
     selection?.addRange(range);
     element.dispatchEvent(new PointerEvent('pointerup',{bubbles:true}));
   });
   const explanation=page.getByRole('complementary',{name:'About “sometimes”'});
   await expect(explanation).toContainText('add a count, duration, or timeframe');
   if(preset==='Default'){
     const highlight=await editor.evaluate(el=>{
       const name='observation-active';
       const registered=CSS.highlights?.get(name);
       const rules:CSSStyleRule[]=[];
       const walk=(list:CSSRuleList)=>{for(const rule of Array.from(list)){
         if(rule instanceof CSSStyleRule&&rule.selectorText.endsWith('::highlight('+name+')')){
           const base=rule.selectorText.slice(0,-('::highlight('+name+')').length);
           if(el.matches(base))rules.push(rule);
         }else if('cssRules' in rule)walk((rule as CSSGroupingRule).cssRules);
       }};
       for(const sheet of Array.from(document.styleSheets))walk(sheet.cssRules);
       return {ranges:registered?Array.from(registered).map(range=>({inside:el.contains(range.startContainer)&&el.contains(range.endContainer),length:range.toString().length})):[],rules:rules.map(rule=>({selector:rule.selectorText,source:rule.style.getPropertyValue('--allneeds-audit-origin'),paint:rule.style.getPropertyValue('background-color')}))};
     });
     expect(highlight.ranges.some(range=>range.inside&&range.length==='sometimes'.length)).toBe(true);
     expect(highlight.rules).toHaveLength(1);
     expect(highlight.rules[0]!.source).toContain('src/ui/primitives.module.css');
     expect(highlight.rules[0]!.paint).toContain('var(--attention)');
     const before=await editor.screenshot({animations:'disabled',caret:'hide'});
     // The actual named highlight is a browser-rendered text range, not an
     // ordinary DOM pseudo. Perturb its real rule, leaving text and ranges
     // intact, and verify the editor pixels change and then restore.
     const original=await editor.evaluate((el)=>{
       const selector='::highlight(observation-active)';
       const walk=(rules:CSSRuleList):CSSStyleRule|undefined=>{
         for(const rule of Array.from(rules)){
           if(rule instanceof CSSStyleRule&&rule.selectorText.endsWith(selector)&&el.matches(rule.selectorText.slice(0,-selector.length)))return rule;
           if('cssRules' in rule){const found=walk((rule as CSSGroupingRule).cssRules);if(found)return found;}
         }
       };
       const rule=Array.from(document.styleSheets).map(sheet=>walk(sheet.cssRules)).find(Boolean);
       if(!rule)throw Error('Missing active highlight rule');
       const original=rule.style.cssText;
       rule.style.setProperty('background-color','rgb(255, 0, 255)');
       return {original,selector:rule.selectorText};
     });
     try{
       const changed=await editor.screenshot({animations:'disabled',caret:'hide'});
       expect(changed.equals(before)).toBe(false);
       await info.attach('active-highlight-counterfactual',{body:changed,contentType:'image/png'});
     }finally{
       await editor.evaluate((_element,{original,selector})=>{
         const walk=(rules:CSSRuleList):boolean=>{
           for(const rule of Array.from(rules)){
             if(rule instanceof CSSStyleRule&&rule.selectorText===selector){rule.style.cssText=original;return true;}
             if('cssRules' in rule&&walk((rule as CSSGroupingRule).cssRules))return true;
           }return false;
         };
         if(!Array.from(document.styleSheets).some(sheet=>walk(sheet.cssRules)))throw Error('Missing rule to restore');
       },original);
     }
     const restored=await editor.screenshot({animations:'disabled',caret:'hide'});
     expect(restored.equals(before)).toBe(true);
     await info.attach('active-highlight-source',{body:JSON.stringify(highlight),contentType:'application/json'});
   }
   await capture('observations.text-explanation',explanation);
   await explanation.getByRole('button',{name:'Close text explanation'}).click();
   await editor.fill('Tuesday at 3 p.m. in the kitchen, I heard “Please wait” twice. I feel anxious, I need rest, and I felt ignored.');
   await expect(editor).toHaveAttribute('data-annotation-count',/[1-9]\d*/);
   await capture('observations.annotated',editor);
   await page.getByRole('button',{name:'Explore possible feelings and needs'}).click();
   await capture('observations.results',page.getByRole('heading',{name:'Feelings and Needs to explore'}));
   await page.getByText('Research behind observations',{exact:true}).click();
   const guide=page.locator('#observation-guide');
   const researchPicker=guide.getByRole('combobox',{name:'Research topic',exact:true});
   const researchTabs=guide.getByRole('navigation',{name:'Research topics',includeHidden:true});
   await expect(guide.getByRole('heading',{name:'Research behind observations'})).toBeVisible();
   if(viewport.width<760){
     await expect(researchTabs).toBeHidden();
     await capture('observations.research',researchPicker);
   }else{
     await expect(researchPicker).toBeHidden();
     await capture('observations.research',researchTabs);
   }
   await guide.getByRole('link',{name:/^Reference 1:/}).first().click();
   const source=guide.locator('#observation-guide-source-nock-kurtz');
   await expect(source).toBeFocused();
   await capture('observations.research-reference',source);

   }
   if(group.id==='wheel'){
   await visit(page,'/feelings/emotions-wheel');
   await capture('wheel.graph',page.getByRole('img',{name:'Interactive emotion and feeling wheel'}));
   await capture('wheel.list',page.locator('details[open]').filter({hasText:'Browse as a list'}).first());
   const slice=page.locator('svg [data-ui-owner="PlotLink"]').first();
   await slice.focus();
   await expect(slice).toBeFocused();
   await capture('wheel.keyboard-focus',slice);

   }
   if(group.id==='checkin'){
   await visit(page,'/alexithymia-support');
   await page.getByRole('button',{name:'Start check-in',exact:true}).click();
   const frame=page.locator('article[data-page-immersive="true"]');
   const observation=page.getByRole('textbox',{name:'What happened?',exact:true});
   await observation.fill('Synthetic observation for interface audit.');
   // The compact workflow presents the step in its app bar rather than
   // relying on the desktop stage header, which is intentionally hidden.
   // Verify a stage-specific, visible interaction in both layouts.
   const stageTargets=[
     observation,
     frame.getByRole('button',{name:/^Body clues/}),
     frame.getByRole('searchbox',{name:'Search feelings and other emotion words'}),
     frame.getByRole('button',{name:'Add Needs',exact:true}),
     frame.getByRole('button',{name:'Continue in Journal',exact:true}),
   ];
   const stage=async(n:number)=>{
     await expect(frame).toHaveAttribute('data-workflow-stage',String(n));
     await capture('checkin.'+n,stageTargets[n-1]!);
   };
   await stage(1);
   await page.getByRole('button',{name:'Get help describing what happened'}).click();
   const help=page.getByRole('dialog',{name:'Writing tips',exact:true});
   await capture('checkin.writing-help',help);
   await help.getByRole('button',{name:'Close Writing tips'}).click();
   await page.getByRole('button',{name:'Continue',exact:true}).click();
   await stage(2);
   await page.getByRole('button',{name:/^Body clues/}).click();
   const body=page.getByRole('dialog',{name:'Body clues',exact:true});
   await capture('checkin.body',body);
   const cue=body.getByRole('slider',{name:'Tight or constricted intensity',exact:true});
   await cue.fill('5');
   await expect(cue).toHaveValue('5');
   await capture('checkin.body-rated',cue);
   await body.getByRole('button',{name:'Done',exact:true}).click();
   await page.getByRole('button',{name:/^Overall feeling/}).click();
   const overall=page.getByRole('dialog',{name:'Overall feeling',exact:true});
   await capture('checkin.overall',overall);
   const mixed=overall.getByRole('button',{name:'Mixed feelings',exact:true});
   await mixed.click();
   await expect(mixed).toHaveAttribute('aria-pressed','true');
   await capture('checkin.overall-mixed',mixed);
   const power=overall.getByRole('group',{name:'Ability to influence what happens',exact:true});
   await expect(power).toHaveAttribute('data-ui-owner','PointScale');
   const point=power.getByRole('radio',{name:'Ability to influence what happens: position 3 of 5',exact:true});
   await point.check();
   await expect(point).toBeChecked();
   await expect(power.getByText('Selected: 3 of 5',{exact:true})).toBeVisible();
   await capture('checkin.discrete-point-rated',power);
   await power.getByLabel('About Ability to influence what happens',{exact:true}).click();
   const detail=power.getByText('This asks whether you feel able to influence or respond to what is happening. It is not asking whether you should be in control.',{exact:true});
   await capture('checkin.discrete-point-help',detail);
   await power.getByRole('button',{name:'Not sure',exact:true}).click();
   await expect(point).not.toBeChecked();
   await expect(power.getByText('No rating selected',{exact:true})).toBeVisible();
   await capture('checkin.discrete-point-cleared',power);
   await overall.getByRole('button',{name:'Done',exact:true}).click();
   await page.getByRole('button',{name:'Continue to words',exact:true}).click();
   await stage(3);
   await page.getByRole('radio',{name:'All words',exact:true}).click();
   await page.getByRole('searchbox',{name:'Search feelings and other emotion words'}).fill('Calm');
   const slider=page.getByRole('slider',{name:'Calm intensity',exact:true});
   await slider.fill('5');
   await capture('checkin.word-selected',slider);
   const options=page.getByRole('button',{name:'Options for Calm',exact:true});
   await revealWordControl(options);
   await expect(options).toHaveAttribute('data-ui-role','quiet');
   const glyph=options.locator('svg[data-ui-owner="LineIcon"][data-glyph="search"]');
   await expect(glyph).toHaveAttribute('data-ui-role','detailGlyph');
   const detailPaint=await glyph.evaluate(el=>{const css=getComputedStyle(el);return {stroke:css.stroke,ink:css.color,width:parseFloat(css.strokeWidth),size:el.getBoundingClientRect().height};});
   expect(detailPaint.stroke).toBe(detailPaint.ink);
   expect(detailPaint.width).toBe(1.5);
   expect(detailPaint.size).toBeLessThanOrEqual(14.5);
   await capture('checkin.word-detail-glyph',glyph);
   await options.click();
   const word=page.getByRole('dialog',{name:'Calm',exact:true});
   await capture('checkin.word-options',word);
   await expect(word.locator('[data-ui-owner="WordLabel"]').first()).toBeVisible();
   await word.getByRole('button',{name:'Close Calm'}).click();
   await page.getByRole('button',{name:'Continue',exact:true}).click();
   await stage(4);
   await page.getByRole('button',{name:'Add Needs',exact:true}).click();
   const needPicker=page.getByRole('dialog',{name:'What matters to you here?',exact:true});
   await needPicker.getByRole('searchbox').fill('Understanding');
   await needPicker.getByRole('button',{name:'Understanding',exact:true}).click();
   await capture('checkin.needs-picker',needPicker);
   await needPicker.getByRole('button',{name:'Done',exact:true}).click();
   await page.getByRole('button',{name:'Continue to your words',exact:true}).click();
   await stage(5);

   }
   if(group.id.startsWith('checkin-material-')){
     const material=group.id.slice('checkin-material-'.length);
     if(!(material in pageMaterials))throw new Error('Unknown material '+material);
     await visit(page,'/alexithymia-support');
     await page.getByRole('button',{name:'Start check-in',exact:true}).click();
     const frame=page.locator('article[data-page-immersive="true"]');
     const observation=frame.getByRole('textbox',{name:'What happened?',exact:true});
     const written='Synthetic material audit observation.';
     await observation.fill(written);
     await expect(observation).toHaveValue(written);
     const launcher=viewport.width<=640?frame.getByRole('button',{name:'Customize this page',exact:true}):nav.getByRole('button',{name:'Customizer',exact:true});
     const swap=async(value:string,n:number)=>{
       await launcher.click();
       await panel.getByRole('region',{name:'This page'}).getByLabel('Check-in material',{exact:true}).selectOption(value);
       await panel.getByRole('button',{name:'Close customizer'}).click();
       await expect(frame).toHaveAttribute('data-page-material',value);
       await expect(frame).toHaveAttribute('data-workflow-stage',String(n));
       expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
     };
     const stages=[
       observation,
       frame.getByRole('button',{name:/^Body clues/}),
       frame.getByRole('searchbox',{name:'Search feelings and other emotion words'}),
       frame.getByRole('button',{name:'Add Needs',exact:true}),
       frame.getByRole('button',{name:'Continue in Journal',exact:true}),
     ];
     const verify=async(n:number)=>{
       // Change to a different face and back in the current stage. The
       // frame and its real interactive control must survive both changes.
       await swap(material==='device'?'paper':'device',n);
       await expect(stages[n-1]!).toBeVisible();
       if(n===1)await expect(observation).toHaveValue(written);
       await swap(material,n);
       await capture('checkin-material.'+material+'.stage-'+n,stages[n-1]!);
     };
     await verify(1);
     await expect(observation).toHaveValue(written);
     await frame.getByRole('button',{name:'Continue',exact:true}).click();
     await frame.getByRole('button',{name:/^Body clues/}).click();
     const body=page.getByRole('dialog',{name:'Body clues',exact:true});
     await body.getByRole('slider',{name:'Tight or constricted intensity',exact:true}).fill('5');
     await body.getByRole('button',{name:'Done',exact:true}).click();
     await verify(2);
     await frame.getByRole('button',{name:/^Body clues/}).click();
     await expect(body.getByRole('slider',{name:'Tight or constricted intensity',exact:true})).toHaveValue('5');
     await body.getByRole('button',{name:'Done',exact:true}).click();
     await frame.getByRole('button',{name:'Continue to words',exact:true}).click();
     await frame.getByRole('radio',{name:'All words',exact:true}).click();
     await stages[2]!.fill('Calm');
     const slider=frame.getByRole('slider',{name:'Calm intensity',exact:true});
     await slider.fill('5');
     await verify(3);
     await expect(stages[2]!).toHaveValue('Calm');
     await expect(slider).toHaveValue('5');
     await frame.getByRole('button',{name:'Continue',exact:true}).click();
     await stages[3]!.click();
     const picker=page.getByRole('dialog',{name:'What matters to you here?',exact:true});
     await picker.getByRole('searchbox').fill('Understanding');
     await picker.getByRole('button',{name:'Understanding',exact:true}).click();
     await picker.getByRole('button',{name:'Done',exact:true}).click();
     await verify(4);
     await expect(frame.getByLabel('Remove Understanding',{exact:true})).toBeVisible();
     await frame.getByRole('button',{name:'Continue to your words',exact:true}).click();
     await verify(5);
     await expect(stages[4]!).toBeEnabled();
     // Persisted draft content survives a real route reload and resume.
     await visit(page,'/alexithymia-support');
     await page.getByRole('button',{name:'Continue previous check-in',exact:true}).click();
     await expect(frame).toHaveAttribute('data-workflow-stage','5');
     await expect(frame).toHaveAttribute('data-page-material',material);
     await expect(stages[4]!).toBeEnabled();
   }
   if(group.id==='journal'){
   await visit(page,'/inventory/journal');
   const history=page.getByLabel('Emotional history',{exact:true});
   await capture('history.empty',history.getByRole('heading',{name:'History',exact:true}));
   await page.evaluate(()=>{
     const now=new Date();const yesterday=new Date(now);yesterday.setDate(now.getDate()-1);
     const base={emotion:'Calm',intensity:5,feelings:[{feeling:'Calm',intensity:5}],needs:['rest'],tags:['synthetic'],sensations:[],strategies:[],source:'journal',notes:'Synthetic audit entry.'};
     localStorage.setItem('allneeds.v2.journal',JSON.stringify({schemaVersion:1,savedAt:now.toISOString(),data:{entries:[{...base,id:'audit-today',dateISO:now.toISOString(),mood:{kind:'rated',value:3,arousal:1}},{...base,id:'audit-yesterday',dateISO:yesterday.toISOString(),mood:{kind:'rated',value:-1,arousal:2}}]}}));
   });
   await visit(page,'/inventory/journal');
   await capture('history.populated',page.getByRole('button',{name:'Turn to older journal page'}));
   const settingsButton=page.getByRole('button',{name:'History settings'});
   const settingsGlyph=settingsButton.locator('svg[data-ui-owner="LineIcon"][data-glyph="settings"]');
   await expect(settingsGlyph).toBeVisible();
   const settingsPaint=await settingsGlyph.evaluate(el=>{const css=getComputedStyle(el);return {stroke:css.stroke,ink:css.color};});
   expect(settingsPaint.stroke).toBe(settingsPaint.ink);
   await capture('history.settings-glyph',settingsGlyph);
   await settingsButton.click();
   await capture('history.settings',page.getByLabel('History settings',{exact:true}));
   await page.getByRole('button',{name:'Close History settings'}).click();
   await page.getByRole('button',{name:'New entry',exact:true}).click();
   const choice=page.getByRole('dialog',{name:'New entry',exact:true});
   await capture('journal.choice',choice);
   await choice.getByRole('button',{name:'Write directly in Journal',exact:true}).click();
   const journal=page.getByRole('dialog',{name:'Journal',exact:true});
   await capture('journal.writing',journal.getByLabel('Journal writing page'));
   await journal.getByRole('button',{name:'Feeling',exact:true}).click();
   const feelings=page.getByRole('dialog',{name:'Feelings',exact:true});
   await capture('journal.feeling-picker',feelings);
   await feelings.getByRole('button',{name:'Close Feelings',exact:true}).click();
   await journal.getByRole('button',{name:'Needs',exact:true}).click();
   const needs=page.getByRole('dialog',{name:'Needs',exact:true});
   await capture('journal.need-picker',needs);
   await needs.getByRole('button',{name:'Done',exact:true}).click();
   await journal.getByLabel('Reflection',{exact:true}).fill('Synthetic unfinished audit page.');
   await journal.getByRole('button',{name:'Turn to older journal page',exact:true}).click();
   const edit=journal.getByRole('button',{name:'Edit entry',exact:true});
   await capture('journal.read',edit);
   await edit.click();
   await capture('journal.edit',journal.getByLabel('Reflection',{exact:true}));

   }
   if(group.id==='inventory'){
   await visit(page,'/inventory');
   await page.getByRole('tab',{name:/Strategies/}).click();
   await capture('inventory.empty',page.getByText('Nothing saved yet. Add a personal strategy or save one from a need page.',{exact:true}));
   await page.evaluate(()=>{
     const stamp=new Date().toISOString();
     localStorage.setItem('allneeds.v2.inventory',JSON.stringify({schemaVersion:1,savedAt:stamp,data:{items:[{id:'audit-freedom',title:'Synthetic strategy',description:'Take a short break.',need:'Freedom',needSlug:'freedom',needSlugs:['freedom'],tags:['freedom'],personal:true,sourceNeedPage:'freedom',strategySlug:'',createdAt:stamp,visibility:'private'}]}}));
   });
   await visit(page,'/inventory');
   await page.getByRole('tab',{name:/^Needs/}).click();
   const covered=page.getByRole('button',{name:/^Freedom, 1 saved strategy/});
   const missing=page.getByRole('button',{name:/^Rest, no saved strategies/});
   await expect(covered.locator('xpath=..')).toHaveAttribute('data-ui-owner','PrintedRow');
   await expect(covered.locator('xpath=..')).toHaveAttribute('data-row-tone','covered');
   await expect(covered.locator('[data-ui-owner="StatusMark"]')).toHaveText('✓');
   await expect(missing.locator('xpath=..')).toHaveAttribute('data-row-tone','missing');
   await expect(missing.locator('[data-ui-owner="StatusMark"]')).toBeEmpty();
   await capture('inventory.coverage',covered);
   await covered.click();
   const popover=page.getByRole('region',{name:'Freedom strategies'});
   await capture('inventory.popover',popover);
   await popover.getByRole('button',{name:'Open Synthetic strategy in Strategies'}).click();
   const card=page.locator('#inventory-strategy-audit-freedom');
   await capture('inventory.strategy',card);
   const status=card.locator('[data-ui-owner="VisibilityMark"][data-visibility="private"]');
   await expect(status).toHaveText('Private');
   await capture('inventory.visibility-mark',status);
   await card.getByLabel('More actions for Synthetic strategy').click();
   const menuFace=card.locator('details[open] [data-material-role="paper"]');
   await expect(menuFace).toBeVisible();
   await capture('inventory.strategy-menu',menuFace);
   await card.getByRole('button',{name:'Edit',exact:true}).click();
   await capture('inventory.edit',card.getByLabel('Strategy name'));

   }
   if(group.id==='feed'){
   await visit(page,'/feed');
   await capture('feed.empty',page.getByText('No shared strategies found for this view yet.',{exact:true}));
   // Transport has a separate explicit refresh contract. These state captures
   // exercise actual cached data hydration, not the network mock.
   await seedReviewedSharedFeed(page);
   await visit(page,'/feed');
   await capture('feed.populated-signed-out',page.getByText('Read a character driven novel',{exact:true}));
   const card=page.getByRole('feed',{name:'Shared strategies',exact:true}).locator('[data-strategy-card]').filter({has:page.getByRole('heading',{name:'Read a character driven novel',exact:true})});
   const visibility=card.getByRole('img',{name:'Public strategy',exact:true});
   await expect(visibility).toHaveAttribute('data-ui-owner','VisibilityMark');
   await expect(visibility.locator('[data-ui-owner="LineIcon"][data-glyph="public"]')).toBeVisible();
   await capture('feed.visibility-mark',visibility);
   await card.getByLabel('Needs supported by Read a character driven novel',{exact:true}).click();
   const needsFace=card.locator('details[open] [data-material-role="paper"]');
   await expect(needsFace.getByText('connection',{exact:false})).toBeVisible();
   await capture('feed.needs-disclosure',needsFace);
   }
   if(group.id==='bodycues'){
     await visit(page,'/feelings/body-cues');
     const results=page.getByRole('region',{name:'Possible words',exact:true});
     await capture('bodycues.empty',results.getByText('Adjust a cue below to compare possible words.',{exact:true}));
     const slider=page.getByRole('slider',{name:'Tight or constricted intensity',exact:true});
     await slider.fill('5');
     await expect(slider).toHaveValue('5');
     await capture('bodycues.rated',slider);
     const matches=results.locator('[data-empty="false"]');
     await capture('bodycues.matches',matches);
     const pin=results.getByRole('button',{name:/^(?:Pin|Unpin) possible words$/,includeHidden:true});
     if(viewport.width<=640){
       await expect(pin).toBeVisible();
       const wasPinned=await pin.getAttribute('aria-pressed');
       await pin.click();
       await expect(pin).toHaveAttribute('aria-pressed',wasPinned==='true'?'false':'true');
       await capture('bodycues.pin-changed',pin);
     }else{
       await expect(pin).toBeHidden();
       // One cue has at most five associated words. Select a second, disjoint cue to exercise the actual >5 branch.
       const second=page.getByRole('slider',{name:'Relaxed or warm intensity',exact:true});
       await second.fill('5');
       await expect(second).toHaveValue('5');
       const more=results.getByRole('button',{name:/^Show \d+ more matches$/});
       await expect(more).toBeVisible();
       await more.click();
       const fewer=results.getByRole('button',{name:'Show fewer matches',exact:true});
       await expect(fewer).toHaveAttribute('aria-expanded','true');
       await capture('bodycues.desktop-expanded',fewer);
     }
     await results.getByRole('button',{name:'Reset all cues',exact:true}).click();
     await expect(slider).toHaveValue('0');
     await capture('bodycues.reset',results.getByText('Adjust a cue below to compare possible words.',{exact:true}));
   }
   if(group.id==='strategy'){
     await visit(page,'/needs/support');
     const deck=page.locator('[data-strategy-deck]');
     const active=deck.locator('article[data-position="active"]');
     await capture('strategy.deck',active);
     const title=await active.locator('h3').textContent();
     await deck.getByRole('button',{name:'Next strategy',exact:true}).click();
     await expect(active.locator('h3')).not.toHaveText(title!);
     await capture('strategy.next',active);
     const showAll=page.getByRole('button',{name:'View all',exact:true});
     await showAll.click();
     await expect(page.getByRole('button',{name:'View one at a time',exact:true})).toHaveAttribute('aria-pressed','true');
     await capture('strategy.list',deck.locator('article').first());
     await capture('strategy.add-form',page.getByRole('heading',{name:'Add a strategy',exact:true}));
     // Support has an actual top-level narrative and sources. Understanding
     // deliberately keeps the detailed research inside its two lenses.
     const evidence=page.getByRole('region',{name:'Evidence',exact:true});
     await expect(evidence).toHaveAttribute('data-ui-owner','Surface');
     await evidence.locator('summary').filter({hasText:'Details'}).click();
     await capture('strategy.evidence-details',evidence.locator('[data-ui-role="printedSection"]').first());
     await evidence.getByText('Citations',{exact:true}).click();
     const citations=evidence.locator('ol');
     await expect(citations.locator('[data-ui-owner="ReferenceLink"]').first()).toBeVisible();
     await capture('strategy.evidence-citations',citations);
     await visit(page,'/needs/understanding');
     const lenses=page.getByRole('region',{name:'This need can involve',exact:true});
     const lens=lenses.locator('article[data-ui-owner="Surface"]').first();
     await expect(lens).toHaveAttribute('data-ui-role','paper');
     await expect(lens.locator('[data-ui-owner="SectionHeading"]').first()).toBeVisible();
     await capture('strategy.function-lenses',lens);
     await lens.locator('summary').filter({hasText:'Details'}).click();
     await capture('strategy.lens-details',lens.locator('[data-ui-role="printedSection"]').first());
     await lens.getByText('Citations',{exact:true}).click();
     await capture('strategy.lens-citations',lens.locator('ol'));
   }
   if(group.id==='missing'){
   await visit(page,'/__ui-audit-not-found__');
   await capture('route.missing',page.locator('main h1'));
   }
   expect([...reached].sort()).toEqual(groupExpected.map(s=>s.id).sort());
 }finally{
   await info.attach('state-coverage',{body:JSON.stringify({preset,viewport,browserName,workflow:group.id,notApplicable,expected:groupExpected.map(s=>s.id),reached:[...reached],missing:groupExpected.filter(s=>!reached.has(s.id)).map(s=>s.id),unimplemented:pending.map(s=>s.id)},null,2),contentType:'application/json'});
 }
});
