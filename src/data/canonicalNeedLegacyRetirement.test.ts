import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { fauxFeelings, needs, strategies } from './catalog';
import { compileCatalog } from './compileCatalog.mjs';
import editorial from './editorialCatalog.json';
import { observationInferenceIndex } from './generated/observationInference';
import users from './userStrategies.json';

describe('canonical catalog ownership', () => {
  it('uses the same complete, ordered Need and Faux Feeling families in the app and Observations', () => {
    expect(existsSync('src/data/generated/legacyData.json')).toBe(false);
    expect(needs).toHaveLength(Object.keys(editorial.needs).length);
    for (const [slug, source] of Object.entries(editorial.needs)) {
      const { catalogOrder, title, feelings, fauxFeelings: refs, narrative, sources } = source;
      expect(needs[catalogOrder]).toMatchObject({
        slug, title, feelings, fauxFeelings: refs, evidence: { narrative, sources },
      });
    }
    const lexicon = observationInferenceIndex.catalog;
    expect(lexicon.needs.map(({ slug }) => slug)).toEqual(needs.map(({ slug }) => slug));
    expect(lexicon.fauxFeelings.map(({ slug }) => slug)).toEqual(fauxFeelings.map(({ slug }) => slug));
    for (const item of fauxFeelings) {
      expect(item.needs).toEqual(needs.filter(need => need.fauxFeelings.some(ref => ref.slug === item.slug))
        .map(({ slug, title }) => ({ slug, title })));
    }
  });

  it('keeps inherited claims separate from blank summaries without promoting them to reviewed copy', () => {
    for (const [slug, source] of Object.entries(editorial.needs)) {
      if (!('reviewStatus' in source) || source.reviewStatus !== 'inherited') continue;
      expect(needs[source.catalogOrder]).toMatchObject({
        slug, summary: source.summary, evidence: { claimSummary: source.claimSummary },
      });
    }
  });

  it('rejects duplicate positions and strategy identities across the two owners', () => {
    const duplicate = { ...editorial.needs, duplicate: editorial.needs.safety };
    expect(() => compileCatalog({ ...editorial, needs: duplicate })).toThrow(/catalogOrder/);
    expect(() => compileCatalog({ ...editorial, strategies: [{ slug: 'example', needs: [] }] }, [{ slug: 'example' }])).toThrow(/Duplicate strategy/);
    expect(strategies).toHaveLength(editorial.strategies.length + users.length);
  });
});
