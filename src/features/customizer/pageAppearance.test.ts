import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { pageAppearance,pageKeys,pageKeyForPath,housingKey,displayKey,tuningKey } from './pageAppearance';
import { classicOptions,paperOptions,readAppearanceOptions,sameAppearance } from './appearanceOptions';
import { defaultTheme,surfaceColor,readTheme,THEME_KEY,pageTuningStyle,pageTuningPercent } from './customizerSettings';
import { resolveThemePresetName,themePresets } from './themePresets';

describe('page material recipe',()=>{
  it('covers every route template and distinguishes exact tools from catalog records',()=>{
    const app=readFileSync('src/app/App.tsx','utf8');
    const paths=['/',...Array.from(app.matchAll(/path="([^"]+)"/g),match=>match[1]==='*'?'*':'/'+match[1])];
    expect(Object.values(pageAppearance).map(entry=>entry.path).sort()).toEqual(paths.sort());
    for(const key of pageKeys) expect(pageKeyForPath(pageAppearance[key].path.replace(':slug','test-record'))).toBe(key);
    expect(pageKeyForPath('/feelings/body-cues/')).toBe('pageBodyCues');
    expect(pageKeyForPath('/needs/connection')).toBe('pageNeedDetail');
    expect(pageKeyForPath('/missing/path')).toBe('pageNotFound');
  });
  it('uses independent material settings and the same canonical tool housing',()=>{
    expect(paperOptions.pageCheckIn).toBe('device');
    expect(classicOptions.pageCheckIn).toBe('inherit');
    expect(surfaceColor(housingKey('pageCheckIn'),paperOptions,defaultTheme)).toBe(paperOptions.doorfeeling);
    const changed=readAppearanceOptions({...paperOptions,pageCheckIn:'paper',pageObservations:'device',pageObservationsHousing:'#123456'});
    expect(changed.pageCheckIn).toBe('paper');
    expect(changed.pageFeelings).toBe(paperOptions.pageFeelings);
    expect(surfaceColor(housingKey('pageObservations'),changed,defaultTheme)).toBe('#123456');
    expect(changed.doorobservation).toBe('#123456');
    expect(sameAppearance(changed,paperOptions)).toBe(false);
    expect(resolveThemePresetName({...themePresets[0]!,options:changed,preset:'Default'})).toBe('');
  });
  it('normalizes persisted invalid values and retains page settings in personal presets',()=>{
    const options=readAppearanceOptions({...paperOptions,pageCheckIn:'unknown',pageCheckInHousing:'#aBc'});
    expect(options.pageCheckIn).toBe('inherit');
    expect(options.doorfeeling).toBe('#AABBCC');
    const edited=readAppearanceOptions({...paperOptions,pageCheckIn:'paper',pageNeedDetail:'board',pageCheckInHousing:'#123456'});
    const payload={values:defaultTheme,roundness:10,preset:'My pages',options:edited,savedPresets:[{name:'My pages',values:defaultTheme,roundness:10,options:edited}],updatedAt:123};
    const storage={getItem:(key:string)=>key===THEME_KEY?JSON.stringify(payload):null,setItem:()=>{},removeItem:()=>{}};
    const restored=readTheme(storage,null);
    expect(restored.options).toEqual(edited);
    expect(restored.savedPresets[0]?.options).toEqual(edited);
    expect(resolveThemePresetName(restored)).toBe('My pages');
  });
});

it('inherits global material tuning until a page explicitly overrides its real shared channel',()=>{
 const base={...themePresets[0]!,options:paperOptions};
 expect(pageTuningStyle('pageNeeds',base)).toEqual({});
 const edited={...base,options:readAppearanceOptions({...paperOptions,[tuningKey('pageNeeds')]:13,[displayKey('pageCheckIn')]:'lcd'})};
 expect(edited.options.pageNeedsTuning).toBe(13);
 expect(pageTuningStyle('pageNeeds',edited)['--need-art-strength']).toBe('0.13');
 expect(pageTuningStyle('pageFeelings',edited)).toEqual({});
 expect(pageTuningPercent('pageNeeds',edited.options)).toBe(13);
 expect(edited.options.needInk).toBe(paperOptions.needInk);
 expect(edited.options.pageCheckInDisplay).toBe('lcd');
 expect(edited.options.pageFeelingsDisplay).toBe('recess');
});

it('maps Home and the opened Check-in to canonical tool swatches',()=>{
 expect(housingKey('pageCheckIn')).toBe(housingKey('pageFeelings'));
 expect(housingKey('pageObservations')).toBe('doorobservation');
 expect(housingKey('pageNeeds')).toBe('doorneed');
 const edited=readAppearanceOptions({...paperOptions,doorfeeling:'#2468AC'});
 expect(surfaceColor(housingKey('pageCheckIn'),edited,defaultTheme)).toBe('#2468AC');
 expect(surfaceColor(housingKey('pageFeelings'),edited,defaultTheme)).toBe('#2468AC');
 expect(Object.hasOwn(edited,'pageCheckInHousing')).toBe(false);
});

it('migrates conflicting old Feelings/Check-in swatches deterministically without storing duplicates',()=>{
 const edited=readAppearanceOptions({...paperOptions,pageFeelingsHousing:'#112233',pageCheckInHousing:'#445566'});
 expect(edited.doorfeeling).toBe('#112233');
 expect(Object.hasOwn(edited,'pageFeelingsHousing')).toBe(false);
 expect(Object.hasOwn(edited,'pageCheckInHousing')).toBe(false);
});
