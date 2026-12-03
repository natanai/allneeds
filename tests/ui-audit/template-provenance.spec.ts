import {test,expect} from '../e2e/fixtures';
import {writeFile} from 'node:fs/promises';
import type {TestInfo} from '@playwright/test';
import type {Page} from '@playwright/test';
import type {OccurrenceInventory} from '../e2e/uiAuditCapture';
import {captureMatchedPaint,joinOccurrenceCascade} from './matchedPaint';
import {probePaint} from './paintProvenance';
import {routeMaterials, pageKeyForPath, type PageKey} from '../../src/app/routeMaterials';
const pageKeys = Object.keys(routeMaterials) as PageKey[];

// Large declaration inventories must remain file-backed: embedding them as
// reporter bodies causes Chromium's combined HTML report to exceed V8's
// string limit. Retain every occurrence and declaration as a CI artifact.
async function attachJson(info:TestInfo,name:string,value:unknown){
 const path=info.outputPath(name+'.json');
 await writeFile(path,JSON.stringify(value,null,2),'utf8');
 await info.attach(name,{path,contentType:'application/json'});
}

const selector='html,body,body *';
const widths=[390,1280].filter(width=>!process.env.ALLNEEDS_UI_AUDIT_WIDTH||width===Number(process.env.ALLNEEDS_UI_AUDIT_WIDTH));

async function ready(page:Page,route:string){
 await page.goto(route);
 await expect(page.locator('html')).toHaveAttribute('data-app-state','ready',{timeout:20000});
 await expect(page.locator('#app-boot')).toBeHidden();
 await expect(page.locator('main')).toBeVisible();
 await expect(page.getByText('Loading page…',{exact:true})).toBeHidden();
 await expect(page.getByLabel('Primary navigation magnets')).toHaveAttribute('data-ready','true');
 await page.evaluate(async()=>{await document.fonts.ready;});
}
async function capture(page:Page,scenario:string){
 const result=await page.evaluate(async scenario=>{
  const flush=(window as Window&{__flushUiAudit?:(scenario:string)=>Promise<OccurrenceInventory|undefined>}).__flushUiAudit;
  if(!flush)throw Error('Missing occurrence capture');
  return flush(scenario);
 },scenario);
 if(!result)throw Error('No stable rendered inventory');
 return result;
}

/** Initial Default, one genuine route per template. This is an evidence
 * collection gate, NOT certification that the recorded paint is authorized.
 * The full record/state/preset matrix and same-value/indirect causal effects
 * remain separate requirements. Chromium also captures losing declarations. */
for(const width of widths)for(const key of pageKeys)test('template provenance / '+key+' / '+width,async({page,browserName},info)=>{
 test.skip(process.env.ALLNEEDS_UI_AUDIT!=='1','Requires instrumented build');
 test.setTimeout(360000);
 await page.setViewportSize({width,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});
 let route:string=routeMaterials[key].path;
 if(route==='*')route='/__ui-audit-not-found__';
 else if(route.endsWith('/:slug')){
  const catalog=route.slice(0,-6);
  await ready(page,catalog);
  const candidates=page.locator('main a[data-magnet-id]');
  await expect(candidates.first()).toBeAttached();
  const actual=await candidates.evaluateAll((nodes,prefix)=>nodes.map(node=>node.getAttribute('href')).find(href=>href?.startsWith(prefix+'/')),catalog);
  if(!actual)throw Error('No real catalog record: '+catalog);
  route=actual;
 }
 expect(pageKeyForPath(route)).toBe(key);
 await ready(page,route);
 await expect(page.locator('main')).toHaveAttribute('data-page-key',key);
 await expect(page.locator('main [data-ui-owner="PageFrame"]').last()).toBeAttached();
 if(key==='pageHome')await expect(page.getByLabel('Home shortcuts',{exact:true})).toHaveAttribute('data-ready','true');
 const inventory=await capture(page,'template-provenance-'+key);
 expect(inventory.elementCount).toBe(inventory.occurrences.length);
 expect(inventory.visibleCount).toBeGreaterThan(0);
 await page.screenshot({path:info.outputPath('route.png')});
 const matched=await captureMatchedPaint(page,selector,{maxTargets:inventory.elementCount});
 const join=joinOccurrenceCascade(inventory,matched);
 await attachJson(info,'matched-declarations',{join,matched});
 if(browserName==='chromium'){
  expect(join.status).toBe('joined');
  expect(join.missing).toEqual([]);
  expect(join.extra).toEqual([]);
  expect(join.identityMismatches).toEqual([]);
  expect(join.omittedTargets).toBe(0);
 }else expect(matched.status).toBe('unsupported');
 const portable=await probePaint(page,selector,{declarations:true});
 await attachJson(info,'portable-local-paint',portable);
 // Count alone can conceal duplicate/missing occurrences. Compare the
 // complete structural identities, including non-rendered elements.
 const identity=inventory.occurrences.map(r=>({targetOrdinal:r.ordinal,domPath:r.domPath,tag:r.tag,owner:r.owner,role:r.uiRole,source:r.source,callsite:r.callsite}));
 expect(portable.targets).toEqual(identity);
 expect(portable.targetCount).toBe(inventory.elementCount);
 expect(portable.unstableTargets).toBe(0);
 expect(portable.unreadableSheets).toBe(0);
 const localContributions=portable.contributions.filter(c=>c.ownership==='local');
 await info.attach('template-coverage-summary',{body:JSON.stringify({key,route,width,browserName,preset:'Default',occurrences:inventory.elementCount,visible:inventory.visibleCount,pseudos:inventory.pseudoCount,pseudoReadFailures:inventory.pseudoReadFailures,matchedStatus:join.status,computedMismatches:join.computedMismatches.length,localContributions:localContributions.length,unmappedRules:portable.unmappedRules,sharedRulesProbed:portable.sharedRulesProbed,limitations:['one record per detail template; default entry state','local CSSOM causal removal is not a universal winning-declaration proof','shared rule internals and all other presets/states still require review']},null,2),contentType:'application/json'});
});
