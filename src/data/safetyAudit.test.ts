import { describe, expect, it } from 'vitest';

import { needsBySlug, strategiesBySlug } from './catalog';

describe('approved Safety audit package', () => {
  it('ships the approved Safety copy and sources', () => {
    const safety = needsBySlug.get('safety');

    expect(safety?.summary).toBe(
      'Across evolutionary history, avoiding harm depended on detecting danger, taking protective action, and recognizing when conditions were safe enough to return to other activities. We may be motivated to create distance from harm, seek shelter or trustworthy people, set boundaries, reduce exposure, and look for credible signs that danger has passed. Protective responses can change with the situation rather than following one fixed pattern. Tending to Safety can mean responding when danger is present while also noticing when enough safety has returned for rest, exploration, connection, and other goals.',
    );

    expect(safety?.evidence?.sources.map((source) => source.url)).toEqual([
      'https://pubmed.ncbi.nlm.nih.gov/34957848/',
      'https://pubmed.ncbi.nlm.nih.gov/25852451/',
      'https://pubmed.ncbi.nlm.nih.gov/17717184/',
      'https://pubmed.ncbi.nlm.nih.gov/39167292/',
      'https://pubmed.ncbi.nlm.nih.gov/38698734/',
      'https://pubmed.ncbi.nlm.nih.gov/35501429/',
    ]);
  });

  it('keeps the protected Safety submission untouched', () => {
    expect(strategiesBySlug.get('comfy-gaming')).toMatchObject({
      provenance: 'user',
      contributor: { name: 'Autumn' },
      summary: 'Stardew Valley or Skyrim or something else I have played a million times before that I cherish and can decompress with after a long day of uncomfortability.',
    });
  });
});
