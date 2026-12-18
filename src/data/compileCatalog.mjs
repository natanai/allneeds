import { compileFeelingCatalog } from './compileFeelingCatalog.mjs';

/** One ordered set of identities for Vite, Observations and the upload importer. */
export function compileCatalog(editorial, users = []) {
  const feelings = compileFeelingCatalog(editorial.feelings);
  const entries = Object.entries(editorial.needs).sort(([, a], [, b]) => a.catalogOrder - b.catalogOrder);
  const needs = entries.map(([slug, need], order) => {
    if (need.catalogOrder !== order || !need.title || !Array.isArray(need.feelings)
      || !Array.isArray(need.fauxFeelings) || !Array.isArray(need.strategies)) {
      throw new Error(`Need ${slug} has incomplete ownership or invalid catalogOrder.`);
    }
    return {
      slug,
      title: need.title,
      category: need.category,
      summary: need.summary,
      feelings: need.feelings,
      fauxFeelings: need.fauxFeelings,
      strategies: [...need.strategies],
      evidence: {
        claimSummary: need.claimSummary ?? need.summary,
        narrative: need.narrative,
        sources: need.sources,
        ...(need.lenses?.length ? { lenses: need.lenses } : {}),
      },
    };
  });
  const fauxFeelings = editorial.fauxFeelings.map(({ slug, title, feelings }) => ({
    slug, title, feelings,
    needs: needs
      .filter((need) => need.fauxFeelings.some((reference) => reference.slug === slug))
      .map((need) => ({ slug: need.slug, title: need.title })),
  }));

  const strategies = editorial.strategies.map(({ slug, title, summary, needs, evidence }) => ({
    slug, title, summary, supportedNeeds: needs, provenance: 'system',
    ...(evidence ? { evidence } : {}),
  }));
  const seen = new Set(strategies.map(({ slug }) => slug));
  const needsBySlug = new Map(needs.map((need) => [need.slug, need]));
  const positions = editorial.userStrategyPositions;
  const position = ({ slug }) => positions[slug] ?? Number.MAX_SAFE_INTEGER;
  // Two protected submissions already occupied positions within the original deck.
  // Only their positions belong here. The registry owns every word and association.
  for (const user of [...users].sort((a, b) => position(a) - position(b))) {
    const { slug, title, summary, contributor } = user;
    if (seen.has(slug)) throw new Error(`Duplicate strategy slug: ${slug}.`);
    seen.add(slug);
    strategies.splice(position(user), 0, {
      slug, title, summary, supportedNeeds: user.needs, provenance: 'user',
      ...(contributor ? { contributor } : {}),
    });
    for (const ref of user.needs) {
      const need = needsBySlug.get(ref.slug);
      if (!need) throw new Error(`Strategy ${slug} references unknown Need ${ref.slug}.`);
      if (!need.strategies.some((entry) => entry.slug === slug)) need.strategies.push({ slug, title });
    }
  }
  return { feelings, needs, fauxFeelings, strategies };
}
