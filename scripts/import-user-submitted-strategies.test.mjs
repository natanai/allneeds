import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

import {
  normalizeSubmittedStrategy,
  strategyKey,
} from './import-user-submitted-strategies.mjs';

const validNeeds = new Map([
  ['rest', 'Rest'],
  ['connection', 'Connection'],
]);

describe('user submitted strategy importer', () => {
  it('imports all current Needs and skips a duplicate from a previously published submission', () => {
    const root = mkdtempSync(join(tmpdir(), 'allneeds-import-'));
    try {
      const uploads = join(root, 'data/user-strategy-uploads');
      const published = join(root, 'src/data/userStrategies.json');
      const source = 'src/data/editorialCatalog.json';
      const catalog = JSON.parse(readFileSync(source, 'utf8'));
      const needSlugs = Object.keys(catalog.needs).sort();
      const existing = { slug: 'existing', title: 'Existing', summary: 'Previously submitted', needs: [{ slug: 'rest', title: 'Rest' }] };
      mkdirSync(uploads, { recursive: true });
      mkdirSync(join(root, 'src/data'), { recursive: true });
      copyFileSync(source, join(root, source));
      writeFileSync(published, JSON.stringify([existing]));
      writeFileSync(join(uploads, 'sample.json'), JSON.stringify([
        { title: 'Test idea', summary: 'For the importer only', needSlugs }, existing,
      ]));
      execFileSync(process.execPath, [resolve('scripts/import-user-submitted-strategies.mjs')], { cwd: root });
      const result = JSON.parse(readFileSync(published, 'utf8'));
      expect(result).toHaveLength(2);
      expect(result[0]).toEqual(existing);
      expect(result[1].needs).toEqual(needSlugs.map(slug => ({ slug, title: catalog.needs[slug].title })));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('normalizes the exported personal strategy shape', () => {
    expect(normalizeSubmittedStrategy({
      title: '  Take a quiet walk  ',
      description: ' Step outside for ten minutes. ',
      needSlugs: ['connection', 'rest', 'rest'],
      contributor: { name: ' Sam ', location: ' KC ' },
    }, validNeeds)).toEqual({
      title: 'Take a quiet walk',
      summary: 'Step outside for ten minutes.',
      needSlugs: ['connection', 'rest'],
      contributor: { name: 'Sam', location: 'KC' },
    });
  });

  it('rejects unknown need slugs before anything can be published', () => {
    expect(() => normalizeSubmittedStrategy({
      title: 'Example',
      description: 'Example description',
      needSlugs: ['not-a-real-need'],
    }, validNeeds)).toThrow(/unknown need slug/i);
  });

  it('treats a published strategy and a rerun export as duplicates despite harmless formatting differences', () => {
    const published = strategyKey({
      title: 'Take a quiet walk',
      summary: 'Step outside for ten minutes.',
      needs: [
        { slug: 'rest', title: 'Rest' },
        { slug: 'connection', title: 'Connection' },
      ],
    });
    const exportedAgain = strategyKey({
      title: ' TAKE A QUIET WALK ',
      description: '  Step outside for ten minutes. ',
      needSlugs: ['connection', 'rest'],
    });
    expect(exportedAgain).toBe(published);
  });
});
