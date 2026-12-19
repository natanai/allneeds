import { useCallback, useEffect, useRef, useState } from 'react';
import {
  loadNeedStrategies, loadOlderStrategies, loadSharedFeedResources,
  readSharedFeedResources, readSharedFeedUpdatedAt, type SharedFeedResources,
} from '../../app/appResources';
import { loadHiddenSharedStrategies } from './sharedStrategyModeration';

function initialView(key: string, scope: string) {
  const cached = readSharedFeedResources(scope, 'recent');
  // A general feed cursor must never be used to page a specific Need.
  const feed: SharedFeedResources = { strategies: cached?.strategies ?? [], error: '' };
  return { key, feed, loading: true, updatedAt: readSharedFeedUpdatedAt(scope, 'recent') };
}

export function useStrategyFeed(scope: string, need = '', viewer = '') {
  const key = JSON.stringify([scope, need, viewer]);
  const [view, setView] = useState(() => initialView(key, scope));
  const generation = useRef(0);

  const load = useCallback(async (refresh = false) => {
    const request = ++generation.current;
    setView(initialView(key, scope));
    const feed: SharedFeedResources = scope === 'hidden'
      ? await loadHiddenSharedStrategies().then(strategies => ({ strategies, error: '' }))
        .catch(() => ({ strategies: [], error: 'Unable to load hidden community strategies.' }))
      : need ? await loadNeedStrategies(need) : await loadSharedFeedResources(scope, 'recent', refresh);
    if (request !== generation.current) return;
    const updatedAt = readSharedFeedUpdatedAt(scope, 'recent') ??
      (scope === 'follows' && !feed.error ? new Date().toISOString() : null);
    setView({ key, feed, updatedAt, loading: false });
    return feed;
  }, [key, scope, need]);

  useEffect(() => {
    void load();
    return () => { generation.current++; };
  }, [load]);

  async function more() {
    if (view.loading || !view.feed.nextCursor) return;
    const request = ++generation.current;
    setView({ ...view, loading: true });
    const feed = await loadOlderStrategies(view.feed, scope, need);
    if (request === generation.current) setView({ ...view, loading: false, feed });
  }

  // Drop a previous account's cards before paint, including on sign-out.
  return { ...(view.key === key ? view : initialView(key, scope)), load, more };
}
