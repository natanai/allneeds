import { needs, needsBySlug } from '../../data/catalog';
import type { EntityRef, Strategy } from '../../domain/models';
import type { SharedFeedStrategy } from '../../app/appResources';
import type { StrategyInventoryIdentity } from '../inventory/inventoryRepository';

const needSlugByTitle = new Map(
  needs.map((need) => [need.title.trim().toLocaleLowerCase(), need.slug]),
);

function normalizeNeedReference(value: unknown) {
  if (typeof value === 'string') {
    const normalized = value.trim();
    if (!normalized) return '';
    const lower = normalized.toLocaleLowerCase();
    if (needsBySlug.has(lower)) return lower;
    return needSlugByTitle.get(lower) ?? lower;
  }
  if (!value || typeof value !== 'object') return '';
  const record = value as Record<string, unknown>;
  if (typeof record.slug === 'string' && record.slug.trim()) {
    return normalizeNeedReference(record.slug);
  }
  if (typeof record.title === 'string' && record.title.trim()) {
    return normalizeNeedReference(record.title);
  }
  return '';
}

export function normalizeSharedStrategyNeeds(strategy: SharedFeedStrategy) {
  const raw = Array.isArray(strategy.needIds) ? strategy.needIds
    : Array.isArray(strategy.supportsNeeds) ? strategy.supportsNeeds
      : Array.isArray(strategy.needs) ? strategy.needs : [];
  return [...new Set(raw.map(normalizeNeedReference).filter(Boolean))];
}

export function sharedStrategySupportsNeed(strategy: SharedFeedStrategy, needSlug: string) {
  const normalizedNeed = needSlug.trim().toLocaleLowerCase();
  return Boolean(normalizedNeed && normalizeSharedStrategyNeeds(strategy).includes(normalizedNeed));
}

export function sharedStrategyOwnerDid(strategy: SharedFeedStrategy) {
  const topLevel = typeof strategy.authorDid === 'string' ? strategy.authorDid.trim() : '';
  const nested = typeof strategy.author?.did === 'string' ? strategy.author.did.trim() : '';
  return topLevel || nested;
}

export function sharedStrategyClientKey(strategy: SharedFeedStrategy) {
  return typeof strategy.clientKey === 'string' ? strategy.clientKey.trim() : '';
}

export function sharedStrategyAuthorName(strategy: SharedFeedStrategy) {
  return strategy.contributor?.name?.trim()
    || strategy.author?.displayName?.trim()
    || strategy.author?.handle?.trim()
    || sharedStrategyOwnerDid(strategy)
    || '';
}

export function sharedStrategyContributorLocation(strategy: SharedFeedStrategy) {
  return strategy.contributor?.location?.trim() || '';
}

export function sharedStrategyDeckSlug(strategy: SharedFeedStrategy) {
  return `community-${String(strategy.id).trim().toLocaleLowerCase()}`;
}

export function sharedStrategyToNeedStrategy(strategy: SharedFeedStrategy): Strategy {
  const supportedNeeds: EntityRef[] = normalizeSharedStrategyNeeds(strategy).map((slug) => {
    const need = needsBySlug.get(slug);
    return { slug, title: need?.title ?? slug };
  });
  const contributorName = sharedStrategyAuthorName(strategy);
  const contributorLocation = sharedStrategyContributorLocation(strategy);
  return {
    slug: sharedStrategyDeckSlug(strategy),
    title: strategy.title?.trim() || 'Untitled strategy',
    summary: strategy.body || '',
    supportedNeeds,
    provenance: 'user',
    ...(contributorName || contributorLocation ? {
      contributor: {
        ...(contributorName ? { name: contributorName } : {}),
        ...(contributorLocation ? { location: contributorLocation } : {}),
      },
    } : {}),
  };
}

export function sharedStrategyContentKey(strategy: Pick<Strategy, 'title' | 'summary' | 'supportedNeeds'>) {
  const needsKey = [...new Set(strategy.supportedNeeds.map((need) => need.slug.trim().toLocaleLowerCase()).filter(Boolean))]
    .sort()
    .join('|');
  return [strategy.title.trim().toLocaleLowerCase(), strategy.summary.trim(), needsKey].join('\u0000');
}

/** Use the same identity on Need cards and Shared Strategies. Owner IDs
 * are only valid for a local original when the account DID matches. */
export function sharedInventoryIdentity(strategy: SharedFeedStrategy, accountDid?: string): StrategyInventoryIdentity {
  const clientKey = sharedStrategyClientKey(strategy);
  return {
    sourceIds: [String(strategy.id), sharedStrategyDeckSlug(strategy)],
    title: strategy.title?.trim() || 'Untitled strategy',
    description: strategy.body || '',
    needSlugs: normalizeSharedStrategyNeeds(strategy),
    contributor: strategy.contributor == null ? undefined : {
      name: strategy.contributor.name ?? undefined,
      location: strategy.contributor.location ?? undefined,
    },
    ...(accountDid && sharedStrategyOwnerDid(strategy) === accountDid && clientKey ? { ownerEntryId: clientKey } : {}),
  };
}
