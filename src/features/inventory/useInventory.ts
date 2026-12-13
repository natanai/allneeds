import { needs } from '../../data/catalog';
import type { InventoryStrategy } from './inventoryRepository';
import { useEffect, useState } from 'react';
import { INVENTORY_CHANGED_EVENT, INVENTORY_STORAGE_KEY, readInventory } from './inventoryRepository';

/** The open bag and the page beneath it always see the same saved cards. */
export function useInventory() {
  const [items, setItems] = useState(readInventory);
  useEffect(() => {
    const refresh = () => setItems(readInventory());
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === INVENTORY_STORAGE_KEY) refresh();
    };
    window.addEventListener(INVENTORY_CHANGED_EVENT, refresh);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener(INVENTORY_CHANGED_EVENT, refresh);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
  return items;
}

export type CoverageFilter = 'all' | 'missing' | 'covered';
const inventoryNeeds = [...needs].sort((left, right) => left.title.localeCompare(right.title));

/** The magnet and the open inventory share the same stocked-first order. */
export function inventoryFolders(inventory: readonly InventoryStrategy[]) {
  const byNeed = new Map<string, InventoryStrategy[]>();
  for (const entry of inventory) {
    for (const slug of new Set(entry.needSlugs)) {
      const pocket = byNeed.get(slug);
      if (pocket) pocket.push(entry);
      else byNeed.set(slug, [entry]);
    }
  }
  const pockets = inventoryNeeds.map(need => ({ need, matching: byNeed.get(need.slug) ?? [] }));
  return [...pockets.filter(pocket => pocket.matching.length), ...pockets.filter(pocket => !pocket.matching.length)];
}

export function visibleFolders(coverage: ReturnType<typeof inventoryFolders>, coverageFilter: CoverageFilter, query = '') {
  return coverage.filter(({ need, matching }) =>
    (!query || need.title.toLocaleLowerCase().includes(query))
    && (coverageFilter === 'all' || coverageFilter === (matching.length ? 'covered' : 'missing')));
}
