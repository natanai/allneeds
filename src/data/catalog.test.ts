import { describe, expect, it } from 'vitest';

import {
  catalogProvenance,
  fauxFeelings,
  fauxFeelingsBySlug,
  feelings,
  feelingsBySlug,
  needs,
  needsBySlug,
  strategies,
  strategiesBySlug,
} from './catalog';
import editorialCatalog from './editorialCatalog.json';
import userStrategies from './userStrategies.json';

function expectUniqueSlugs(entries: Array<{ slug: string }>) {
  expect(new Set(entries.map((entry) => entry.slug)).size).toBe(entries.length);
}

type LocatedUrl = { path: string; url: string };

function collectUrls(value: unknown, path = 'editorialCatalog'): LocatedUrl[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry, index) => collectUrls(entry, `${path}[${index}]`));
  }
  if (!value || typeof value !== 'object') return [];

  return Object.entries(value as Record<string, unknown>).flatMap(([key, entry]) => {
    const entryPath = `${path}.${key}`;
    if (key === 'url' && typeof entry === 'string') return [{ path: entryPath, url: entry }];
    return collectUrls(entry, entryPath);
  });
}

function expectHumanFacingRawUrl({ path, url }: LocatedUrl) {
  const parsed = new URL(url);
  expect(['http:', 'https:'], `${path} must be an HTTP(S) URL`).toContain(parsed.protocol);

  const hostname = parsed.hostname.toLowerCase();
  expect(hostname, `${path} must not point to a ChatGPT intermediary`).not.toBe('chatgpt.com');
  expect(hostname, `${path} must not point to a ChatGPT intermediary`).not.toBe('www.chatgpt.com');
  expect(hostname, `${path} must not point to a legacy ChatGPT intermediary`).not.toBe('chat.openai.com');

  const forbiddenExactParams = new Set(['gclid', 'fbclid', 'mc_cid', 'mc_eid', '_ga']);
  parsed.searchParams.forEach((value, key) => {
    const normalizedKey = key.toLowerCase();
    expect(normalizedKey.startsWith('utm_'), `${path} must not contain tracking parameter ${key}`).toBe(false);
    expect(forbiddenExactParams.has(normalizedKey), `${path} must not contain tracking parameter ${key}`).toBe(false);
    expect(
      normalizedKey === 'origin' && value.toLowerCase() === 'crossref',
      `${path} must not retain the nonessential origin=crossref referral parameter`,
    ).toBe(false);
    expect(value.toLowerCase().includes('chatgpt.com'), `${path} must not route through ChatGPT`).toBe(false);
  });
}

describe('production catalog snapshot', () => {
  it('records the exact source commit', () => {
    expect(catalogProvenance.commit).toBe('7fb6b397d35efc3ceb9cca99aac9a93ddcf18ca3');
  });

  it('keeps canonical editorial citation URLs raw and human-facing', () => {
    // The mechanical migration also carries inherited sources awaiting review.
    // Keep the editorial URL policy scoped to reviewed packages.
    const editorialUrls = collectUrls({
      feelings: editorialCatalog.feelings,
      needs: Object.fromEntries(Object.entries(editorialCatalog.needs)
        .filter(([, need]) => !('reviewStatus' in need && need.reviewStatus === 'inherited'))),
      strategies: editorialCatalog.strategies,
    });
    expect(editorialUrls.length).toBeGreaterThan(0);
    editorialUrls.forEach(expectHumanFacingRawUrl);
  });

  it('contains the imported catalog plus reviewed editorial changes and protected user strategies', () => {
    expect(feelings).toHaveLength(48);
    expect(needs).toHaveLength(67);
    expect(fauxFeelings).toHaveLength(56);

    expect(editorialCatalog.strategies).toEqual([]);
    expect(strategies.map(({ slug }) => slug)).toEqual(userStrategies.map(({ slug }) => slug));
    for (const need of needs) {
      const submitted = userStrategies.filter((entry) => entry.needs.some((ref) => ref.slug === need.slug));
      expect(need.strategies).toEqual(submitted.map(({ slug, title }) => ({ slug, title })));
    }
    [feelings, needs, fauxFeelings, strategies].forEach(expectUniqueSlugs);
  });

  it('keeps profile-owned Nat strategies out of repository catalog data', () => {
    const repositoryProfileStrategies = [...editorialCatalog.strategies, ...userStrategies].filter((strategy: unknown) => {
      const candidate = strategy as {
        contributorName?: string;
        contributorLocation?: string;
        contributor?: { name?: string; location?: string };
      };
      const name = candidate.contributor?.name ?? candidate.contributorName;
      const location = candidate.contributor?.location ?? candidate.contributorLocation;
      return name?.trim().toLowerCase() === 'nat'
        && location?.trim().toLowerCase() === 'missouri';
    });

    expect(repositoryProfileStrategies).toEqual([]);
  });

  it('includes curated user-contributed strategies in their supported needs', () => {
    expect(strategiesBySlug.get('comfy-gaming')).toMatchObject({
      title: 'Comfy gaming',
      summary: 'Stardew Valley or Skyrim or something else I have played a million times before that I cherish and can decompress with after a long day of uncomfortability.',
      supportedNeeds: [{ title: 'Safety', slug: 'safety' }],
      provenance: 'user',
      contributor: { name: 'Autumn' },
    });
    expect(needsBySlug.get('safety')?.strategies).toContainEqual({
      title: 'Comfy gaming',
      slug: 'comfy-gaming',
    });
  });

  it('ships the approved Connection copy and citations', () => {
    const connection = needsBySlug.get('connection');
    expect(connection?.summary).toBe(
      'As a highly social species, humans appear to have evolved strong motivations to maintain connection with others. Across human evolutionary history, social bonds supported protection, caregiving, cooperation, and group living, making social connection consequential for survival and reproduction across generations. This need may drive us to seek others, maintain relationships, repair social ruptures, and coordinate with the people around us. Evolutionary accounts propose that even the discomfort of disconnection may help motivate behavior directed toward restoring socially important bonds.',
    );
    expect(connection?.evidence?.sources).toHaveLength(6);
  });

  it('ships the approved Support copy and citations', () => {
    const support = needsBySlug.get('support');
    expect(support?.summary).toBe(
      'Across human evolutionary history, survival often depended on sharing food, care, information, labor, and risk rather than meeting every demand alone. This need may motivate us to seek help, make our needs visible, notice when others need assistance, and offer or accept emotional, informational, or practical support. Tending to support can distribute burdens, preserve capacity during hardship, and make difficult circumstances more manageable than they would be alone.',
    );
    expect(support?.evidence?.sources).toHaveLength(8);
  });

  it('keeps every catalog relationship pointed at an existing public record', () => {
    feelings.forEach((feeling) => {
      feeling.needs.forEach((need) => expect(needsBySlug.has(need.slug)).toBe(true));
      feeling.fauxFeelings.forEach((fauxFeeling) => expect(fauxFeelingsBySlug.has(fauxFeeling.slug)).toBe(true));
    });
    fauxFeelings.forEach((fauxFeeling) => {
      fauxFeeling.feelings.forEach((feeling) => expect(feelingsBySlug.has(feeling.slug)).toBe(true));
      fauxFeeling.needs.forEach((need) => expect(needsBySlug.has(need.slug)).toBe(true));
    });
    needs.forEach((need) => {
      need.feelings.forEach((feeling) => expect(feelingsBySlug.has(feeling.slug)).toBe(true));
      need.fauxFeelings.forEach((fauxFeeling) => expect(fauxFeelingsBySlug.has(fauxFeeling.slug)).toBe(true));
      need.strategies.forEach((strategy) => expect(strategiesBySlug.has(strategy.slug)).toBe(true));
    });
    strategies.forEach((strategy) => {
      strategy.supportedNeeds.forEach((need) => expect(needsBySlug.has(need.slug)).toBe(true));
    });
  });
});
