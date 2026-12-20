export type SharedFeedStrategy = {
  id: string | number;
  authorDid?: string;
  clientKey?: string | null;
  title?: string;
  body?: string;
  createdAt?: string;
  updatedAt?: string;
  visibility?: 'private' | 'followers' | 'public';
  addCount?: number;
  needIds?: unknown[];
  supportsNeeds?: unknown[];
  needs?: unknown[];
  contributor?: { name?: string | null; location?: string | null } | null;
  author?: { displayName?: string; handle?: string; did?: string };
};

export type SharedFeedResources = {
  strategies: SharedFeedStrategy[];
  error: string;
  nextCursor?: string;
};

export const SHARED_FEED_FRESH_MS = 60 * 60 * 1_000;
const PUBLIC_FEED_STORAGE_KEY = 'allneeds:shared-feed:public-recent:v1';

const PAGE_SIZE = 100;
const unavailable = 'Unable to load shared strategies right now.';
let snapshot: SharedFeedResources | null = null;
let fetchedAt = 0;
let invalidated = false;
let startup: Promise<SharedFeedResources> | null = null;
let needPages = new Map<string, Promise<SharedFeedResources>>();

function hydratePersistedPublicFeed() {
  try {
    const parsed = JSON.parse(window.localStorage.getItem(PUBLIC_FEED_STORAGE_KEY) ?? 'null');
    if (parsed?.version !== 1 || !Number.isFinite(parsed.fetchedAt) || !Array.isArray(parsed.strategies)) return;
    snapshot = { strategies: parsed.strategies, error: '' };
    if (typeof parsed.nextCursor === 'string' && parsed.nextCursor) snapshot.nextCursor = parsed.nextCursor;
    // Old full snapshots predate pagination. Keep them offline but check for older cards.
    if (parsed.strategies.length < PAGE_SIZE || 'nextCursor' in parsed) fetchedAt = parsed.fetchedAt;
  } catch {
    // Unavailable storage falls back to the normal best-effort request.
  }
}

function saveSnapshot(page: SharedFeedResources) {
  snapshot = page;
  invalidated = false;
  fetchedAt = Date.now();
  needPages = new Map();
  try {
    window.localStorage.setItem(PUBLIC_FEED_STORAGE_KEY, JSON.stringify({
      version: 1, fetchedAt, strategies: page.strategies, nextCursor: page.nextCursor ?? null,
    }));
  } catch { /* The memory cache still works. */ }
}

if (typeof window !== 'undefined') hydratePersistedPublicFeed();

export function clearSharedFeedSnapshot() {
  snapshot = null;
  invalidated = true;
  fetchedAt = 0;
  startup = null;
  needPages = new Map();
  try { window.localStorage.removeItem(PUBLIC_FEED_STORAGE_KEY); } catch { /* Memory cache cleared. */ }
}

export function readSharedFeedResources(scope: string, sort: string) {
  return scope === 'public' && sort === 'recent' ? snapshot : null;
}

export function readSharedFeedUpdatedAt(scope: string, sort: string) {
  return readSharedFeedResources(scope, sort) && fetchedAt ? new Date(fetchedAt).toISOString() : null;
}

async function requestPage(scope: string, sort: string, refresh: boolean, need = '', cursor = '') {
  const base = import.meta.env.DEV ? '/allneeds-api' : 'https://backend.allneeds.app/api';
  const query = new URLSearchParams({ scope, sort, limit: String(PAGE_SIZE) });
  if (need) query.set('need', need);
  if (cursor) query.set('cursor', cursor);
  const response = await fetch(`${base}/strategies/feed?${query}`, {
    credentials: 'include',
    cache: refresh || need || cursor ? 'reload' : 'default',
  });
  const data = await response.json();
  if (!response.ok || data?.status !== 'ok' || !Array.isArray(data.strategies)
      || (data.nextCursor != null && (typeof data.nextCursor !== 'string' || data.nextCursor === cursor))) {
    throw new Error(unavailable);
  }
  const result: SharedFeedResources = { strategies: data.strategies, error: '' };
  if (data.nextCursor) result.nextCursor = data.nextCursor;
  return result;
}

function fallback(cached: SharedFeedResources | null): SharedFeedResources {
  return { strategies: cached?.strategies ?? [], error: unavailable };
}

export function loadSharedFeedResources(scope: string, sort: string, refresh = false) {
  // Following results are private to the requesting view.
  if (scope !== 'public' || sort !== 'recent') {
    return requestPage(scope, sort, refresh).catch(() => fallback(null));
  }
  if (startup) return startup;
  const age = Date.now() - fetchedAt;
  if (!refresh && snapshot && fetchedAt && age >= 0 && age < SHARED_FEED_FRESH_MS) {
    return Promise.resolve(snapshot);
  }
  const pending = requestPage(scope, sort, refresh || invalidated).then(page => {
    if (startup === pending) saveSnapshot(page);
    return page;
  }).catch(() => fallback(snapshot)).finally(() => {
    if (startup === pending) startup = null;
  });
  startup = pending;
  return pending;
}

export async function loadNeedStrategies(need: string) {
  const first = await loadSharedFeedResources('public', 'recent');
  if (!first.nextCursor || !need) return first;
  const pages = needPages;
  const cached = pages.get(need);
  if (cached) return cached;
  const pending = requestPage('public', 'recent', false, need).catch(() => {
    pages.delete(need);
    return fallback(first);
  });
  pages.set(need, pending);
  return pending;
}

export async function loadOlderStrategies(current: SharedFeedResources, scope: string, need = '') {
  if (!current.nextCursor) return current;
  try {
    const page = await requestPage(scope, 'recent', false, need, current.nextCursor);
    const byId = new Map(current.strategies.map(card => [String(card.id), card]));
    for (const card of page.strategies) byId.set(String(card.id), card);
    return { ...page, strategies: [...byId.values()] };
  } catch {
    return { ...current, error: 'Could not load more strategies. Try again.' };
  }
}

export async function warmAppResources() {
  await loadSharedFeedResources('public', 'recent');
}
