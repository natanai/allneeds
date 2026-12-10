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
