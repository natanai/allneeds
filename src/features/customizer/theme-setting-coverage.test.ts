import { describe,it,expect } from 'vitest';
import { mkdirSync,readFileSync,readdirSync,writeFileSync } from 'node:fs';
import { appearanceKeys,appearanceChoices,appearanceColors,appearanceRanges,controlGroups,isColor,isRange,appearanceAttributes,type AppearanceKey,type AppearanceOptions } from './appearanceOptions';
import { themePresets,type ThemePreset,type ThemeValues } from './themePresets';
import { themeCssValues,themeRoleMetadata,surfaceColor,contrastForeground } from './customizerSettings';
import { pageKeys,housingKey,displayKey,tuningKey } from './pageAppearance';

type Output=Record<string,string>;
type SettingContract={id:string;settings:string[];status:'pilot_implemented';testFile:string;testTitlePrefix:string;presets:string[];widths:number[];engines:string[];variants:unknown[];derivedChannels:string[];targets:{route:string;owner:string;role:string}[];properties:string[];nonEffects:unknown[];pendingContexts:string[]};
const settingContracts=(JSON.parse(readFileSync('docs/canonical-ui-setting-matrix.json','utf8')) as {contracts:SettingContract[]}).contracts;
function outputs(theme:ThemePreset):Output {
 const result:Output={...themeCssValues(theme),...appearanceAttributes(theme.options),'meta:theme-color':surfaceColor('chrome',theme.options,theme.values)};
 // PageFrame consumes these two outputs directly, not as root variables.
 for(const page of pageKeys){
   const pigment=surfaceColor(housingKey(page),theme.options,theme.values);
   result['page:material:'+page]=theme.options[page];
   result['page:display:'+page]=theme.options[displayKey(page)];
   result['page:tuning:'+page]=String(theme.options[tuningKey(page)]);
   result['page:housing:'+page]=pigment;
   result['page:ink:'+page]=contrastForeground(pigment,theme.values.text);
 }
 return result;
}
function alternatives(key:AppearanceKey):(string|number)[]{
 if(isRange(key)){const [,min,max]=appearanceRanges[key];return [min,max];}
 if(isColor(key))return [...Object.keys(appearanceColors[key][1]),'#010203','#FDFCFB','#C04687'];
 return Object.keys(appearanceChoices[key][1]);
}
function changed(a:Output,b:Output){return [...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>a[k]!==b[k]);}
const walk=(dir:string):string[]=>readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?walk(dir+'/'+entry.name):[dir+'/'+entry.name]);
describe('Customizer derivation inventory (not rendered propagation proof)',()=>{
 it('covers every declared setting with an editable group and complete preset recipe',()=>{
   const grouped=new Set<string>(Object.values(controlGroups).flat());
   expect(appearanceKeys.filter(k=>!grouped.has(k))).toEqual([]);
   expect([...grouped].filter(k=>!appearanceKeys.includes(k as AppearanceKey))).toEqual([]);
   for(const preset of themePresets) expect(Object.keys(preset.options).sort(),preset.name).toEqual([...appearanceKeys].sort());
 });
 it('perturbs every individual setting and emits exact derived output channels',()=>{
   const sourceFiles=walk('src').filter(path=>/\.(?:tsx?|css)$/.test(path)&&!path.includes('.test.'));
   const source=sourceFiles.map(path=>({path,text:readFileSync(path,'utf8')}));
   const sourcesFor=(key:string)=>source.filter(file=>{
     if(key.startsWith('--'))return file.text.includes('var('+key+')')||file.text.includes('var('+key+',')||file.text.includes("getPropertyValue('"+key+"')");
     if(key.startsWith('data-theme-')){
       const datasetKey=key.slice(5).replace(/-([a-z])/g,(_,letter:string)=>letter.toUpperCase());
       return file.text.includes('['+key)||file.text.includes("'"+key+"'")||
         file.text.includes('.dataset.'+datasetKey)||file.text.includes('dataset["'+datasetKey+'"]')||file.text.includes("dataset['"+datasetKey+"']");
     }
     if(key.startsWith('page:'))return file.path==='src/ui/PageFrame.tsx';
     if(key==='meta:theme-color')return file.path==='src/features/customizer/customizerSettings.ts';
     return false;
   }).map(file=>file.path);
   const baseline=new Map(themePresets.map(preset=>[preset.name,outputs(preset)]));
   const cases=[...appearanceKeys.map(key=>({id:'appearance:'+key,key,variants:alternatives(key),kind:'appearance' as const})),
     ...Object.keys(themeRoleMetadata).map(key=>({id:'palette:'+key,key,variants:['#010203','#FDFCFB','#C04687'],kind:'palette' as const})),
     {id:'roundness',key:'roundness',variants:[0,200],kind:'roundness' as const}];
   const rows=cases.map(entry=>{
     const union=new Set<string>();
     const recipes=themePresets.map(preset=>{
       const effects=new Set<string>();
       for(const value of entry.variants){
         const candidate:ThemePreset=entry.kind==='appearance'?{...preset,options:{...preset.options,[entry.key]:value} as AppearanceOptions}:entry.kind==='palette'?{...preset,values:{...preset.values,[entry.key]:String(value)} as ThemeValues}:{...preset,roundness:Number(value)};
         changed(baseline.get(preset.name)!,outputs(candidate)).forEach(key=>{effects.add(key);union.add(key);});
       }
       return {preset:preset.name,outputs:[...effects].sort()};
     });
     return {id:entry.id,kind:entry.kind,alternatives:entry.variants,recipes,outputChannels:[...union].sort().map(key=>({key,textualConsumers:sourcesFor(key)})),renderedProof:'not_verified'};
   });
   const missing=rows.filter(row=>!row.outputChannels.length).map(row=>row.id);
   const unreferenced=rows.flatMap(row=>row.outputChannels.filter(channel=>!channel.textualConsumers.length).map(channel=>({setting:row.id,output:channel.key})));
   // A mapped pilot is never a passing rendered proof. Validate the
   // actual settings and derived channels and enumerate every missing map.
   const ids=new Set(rows.map(row=>row.id));
   const mapped=new Set<string>();
   expect(new Set(settingContracts.map(c=>c.id)).size).toBe(settingContracts.length);
   for(const contract of settingContracts){
     expect(contract.settings.length,contract.id).toBeGreaterThan(0);
     expect(contract.targets.length,contract.id).toBeGreaterThan(0);
     expect(contract.properties.length,contract.id).toBeGreaterThan(0);
     expect(contract.variants.length,contract.id).toBeGreaterThan(1);
     expect(contract.pendingContexts.length,contract.id).toBeGreaterThan(0);
     expect(contract.status,contract.id).toBe('pilot_implemented');
     expect(readFileSync(contract.testFile,'utf8'),contract.id).toContain(contract.testTitlePrefix);
     expect(contract.presets.every(name=>themePresets.some(preset=>preset.name===name)),contract.id).toBe(true);
     for(const id of contract.settings){expect(ids.has(id),id).toBe(true);mapped.add(id);}
     const outputs=new Set(rows.filter(row=>contract.settings.includes(row.id)).flatMap(row=>row.outputChannels.map(channel=>channel.key)));
     for(const channel of contract.derivedChannels)expect(outputs.has(channel),contract.id+' '+channel).toBe(true);
   }
   const mappingCoverage={schemaVersion:1,totalSettings:rows.length,mappedPilotSettings:[...mapped].sort(),unmappedSettings:rows.filter(row=>!mapped.has(row.id)).map(row=>row.id),contracts:settingContracts,verifiedCompleteSettings:[],limitation:'Mapping coverage is not execution, and listed pilots intentionally leave pending contexts.'};
   mkdirSync('test-results/ui-audit',{recursive:true});
   writeFileSync('test-results/ui-audit/setting-mapping-coverage.json',JSON.stringify(mappingCoverage,null,2)+'\n');
   console.log('Rendered setting mapping inventory: '+mapped.size+'/'+rows.length+' settings have pilot contracts; '+mappingCoverage.unmappedSettings.length+' unmapped; no complete setting proof.');
   writeFileSync('test-results/ui-audit/setting-derivations.json',JSON.stringify({schemaVersion:1,settingCount:rows.length,missingDerivedOutputs:missing,unreferencedOutputCandidates:unreferenced,settings:rows,limitations:['Textual consumers are discovery only, not cascade or visible output proof.','Inactive material settings may intentionally produce no effect in particular recipes.','Per-page outputs are derived even when the device housing is not currently rendered.','Every setting still needs real editor and computed-style tests at all applicable roles and states.']},null,2)+'\n');
   console.log('Customizer derivation inventory: '+rows.length+' settings; '+missing.length+' without a derived output; '+unreferenced.length+' unreferenced output candidates');
   expect(missing).toEqual([]);
 });
});
