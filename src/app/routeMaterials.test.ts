import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { routeMaterials, pageKeyForPath, type PageKey } from './routeMaterials';
describe('route compositions', () => {
  it('covers every route template and distinguishes exact tools from catalog records',()=>{
    const app=readFileSync('src/app/App.tsx','utf8');
    const paths=['/',...Array.from(app.matchAll(/path="([^"]+)"/g),match=>match[1]==='*'?'*':'/'+match[1])];
    expect(Object.values(routeMaterials).map(entry=>entry.path).sort()).toEqual(paths.sort());
    for(const key of Object.keys(routeMaterials) as PageKey[]) expect(pageKeyForPath(routeMaterials[key].path.replace(':slug','test-record'))).toBe(key);
    expect(pageKeyForPath('/feelings/body-cues/')).toBe('pageBodyCues');
    expect(pageKeyForPath('/needs/connection')).toBe('pageNeedDetail');
    expect(pageKeyForPath('/missing/path')).toBe('pageNotFound');
  });
});
