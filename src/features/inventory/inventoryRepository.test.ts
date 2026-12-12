import { describe, expect, it, vi } from 'vitest';

import type { StorageDriver } from '../../persistence/storage';
import {
  INVENTORY_STORAGE_KEY,
  INVENTORY_ADDED_EVENT,
  addInventoryStrategy,
  matchInventoryStrategy,
  removeInventoryStrategies,
  createPersonalInventoryEntry,
  isDuplicateStrategy,
  readInventory,
  updateInventoryEntry,
  writeInventory,
} from './inventoryRepository';

class MemoryStorage implements StorageDriver {
  private readonly values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

describe('inventoryRepository', () => {
  it('imports the legacy flat inventory once into the versioned V2 store and keeps old entries Private', () => {
    const storage = new MemoryStorage();
    storage.setItem('nvcApp.inventory', JSON.stringify([{
      id: 'legacy-1',
      title: 'Call a friend',
      description: 'Reach out.',
      needSlug: 'love-caring',
      needSlugs: ['love-caring'],
      tags: ['love-caring'],
      createdAt: '2025-01-01T00:00:00.000Z',
      personal: false,
      visibility: 'private',
    }]));

    expect(readInventory(storage)[0]).toMatchObject({
      title: 'Call a friend',
      visibility: 'private',
      shareWithNat: false,
    });
    expect(JSON.parse(storage.getItem(INVENTORY_STORAGE_KEY) ?? '{}')).toMatchObject({
      schemaVersion: 1,
      data: { items: [{ title: 'Call a friend', needSlugs: ['love-caring'], shareWithNat: false }] },
    });
  });

  it('round-trips a personal strategy, defaults privacy to Private, and detects title/need duplicates', () => {
    const storage = new MemoryStorage();
    const entry = createPersonalInventoryEntry({
      title: '  Take a walk  ',
      description: 'Step outside.',
      needSlugs: ['rest', 'space'],
      needTitle: 'Rest',
    });
    writeInventory([entry], storage);

    expect(readInventory(storage)[0]).toMatchObject({
      title: 'Take a walk',
      personal: true,
      visibility: 'private',
      shareWithNat: false,
      needSlugs: ['rest', 'space'],
    });
    expect(isDuplicateStrategy([entry], 'take a WALK', ['space'])).toBe(true);
    expect(isDuplicateStrategy([entry], 'Take a walk', ['connection'])).toBe(false);
  });

  it('uses Public privacy as the canonical bulk Nat-export signal', () => {
    const entry = createPersonalInventoryEntry({
      title: 'Tea on the porch',
      description: 'Make tea and sit outside.',
      needSlugs: ['rest'],
      needTitle: 'Rest',
      visibility: 'public',
    });
    expect(entry).toMatchObject({ shareWithNat: true, visibility: 'public' });
  });

  it('does not let the legacy share flag silently change a saved Private strategy', () => {
    const privateEntry = createPersonalInventoryEntry({
      title: 'Take a quiet walk',
      description: 'Step outside for ten minutes.',
      needSlugs: ['rest'],
      needTitle: 'Rest',
      visibility: 'private',
    });

    const [normalized] = writeInventory([{ ...privateEntry, shareWithNat: true }], null);

    expect(normalized).toMatchObject({ visibility: 'private', shareWithNat: false });
  });

  it('updates every editable field without changing the stable local identity', () => {
    const entry = createPersonalInventoryEntry({
      title: 'Tea on the porch',
      description: 'Sit outside.',
      needSlugs: ['rest'],
      needTitle: 'Rest',
      firstName: 'Old name',
      location: 'Old place',
      visibility: 'private',
    });

    const updated = updateInventoryEntry(entry, {
      title: '  Tea with a friend  ',
      description: '  Invite someone to sit outside.  ',
      needSlugs: ['connection', 'rest', 'connection'],
      needTitle: 'Connection',
      firstName: 'Nat',
      location: 'Missouri',
      visibility: 'followers',
    });

    expect(updated).toMatchObject({
      id: entry.id,
      createdAt: entry.createdAt,
      title: 'Tea with a friend',
      description: 'Invite someone to sit outside.',
      need: 'Connection',
      needSlug: 'connection',
      needSlugs: ['connection', 'rest'],
      tags: ['connection', 'rest'],
      visibility: 'followers',
      shareWithNat: false,
      contributor: { name: 'Nat', location: 'Missouri' },
      firstName: 'Nat',
      location: 'Missouri',
    });

    expect(updateInventoryEntry(updated, {
      ...updated,
      needTitle: 'Connection',
      firstName: '',
      location: '',
      visibility: 'public',
    })).toMatchObject({
      id: entry.id,
      visibility: 'public',
      shareWithNat: true,
      contributor: undefined,
      firstName: undefined,
      location: undefined,
    });
  });
});

it('emits a deposit only after a new strategy is durably added', () => {
  const storage = new MemoryStorage();
  const events: string[] = [];
  vi.stubGlobal('window', { dispatchEvent: (event: Event) => { events.push(event.type); return true; } });
  try {
    const card = createPersonalInventoryEntry({ title:'Rest', description:'Sit quietly', needSlugs:['rest'], needTitle:'Rest' });
    addInventoryStrategy(card, storage);
    expect(readInventory(storage)).toHaveLength(1);
    addInventoryStrategy(card, storage);
    writeInventory([], storage);
    expect(events.filter(name => name === INVENTORY_ADDED_EVENT)).toHaveLength(1);
    expect(() => addInventoryStrategy(card, null)).toThrow(/storage/);
    expect(events.filter(name => name === INVENTORY_ADDED_EVENT)).toHaveLength(1);
  } finally { vi.unstubAllGlobals(); }
});

it('withdraws selected records without modifying other filed cards', () => {
  const storage = new MemoryStorage();
  const a = createPersonalInventoryEntry({title:'A', description:'A', needSlugs:['rest'], needTitle:'Rest'});
  const b = createPersonalInventoryEntry({title:'B', description:'B', needSlugs:['rest'], needTitle:'Rest'});
  writeInventory([a,b], storage);
  expect(removeInventoryStrategies([a.id], storage).map(entry => entry.id)).toEqual([b.id]);
  expect(readInventory(storage).map(entry => entry.id)).toEqual([b.id]);
  expect(() => removeInventoryStrategies([b.id], null)).toThrow(/storage/);
});

describe('read-only catalog and community membership', () => {
  const identity = { sourceIds: ['16','community-16'], title:'Call a parent', description:'Call a parent you trust.', needSlugs:['support'], contributor:{name:'Nat',location:'Missouri'} };
  const old = { ...createPersonalInventoryEntry({title:identity.title, description:identity.description, needSlugs:['support','belonging'], needTitle:'Support'}), id:'existing-profile-id', personal:false, strategySlug:'call-a-parent', contributor:identity.contributor };
  it('recognizes old source IDs without rewriting any stored records', () => {
    const storage = new MemoryStorage();
    writeInventory([old], storage);
    const before = storage.getItem(INVENTORY_STORAGE_KEY);
    const result = matchInventoryStrategy(readInventory(storage), identity);
    expect(result.saved).toBe(true);
    expect(result.matches.map(entry=>entry.id)).toEqual(['existing-profile-id']);
    expect(result.requiresConfirmation).toBe(true);
    expect(storage.getItem(INVENTORY_STORAGE_KEY)).toBe(before);
  });
  it('does not match title-only collisions, conflicting contributors, other needs or original personal writing', () => {
    const others = [
      {...old,id:'different-body',description:'A different strategy.'},
      {...old,id:'other-author',contributor:{name:'Someone else'}},
      {...old,id:'different-need',needSlugs:['rest']},
      {...old,id:'personal',personal:true},
    ];
    expect(matchInventoryStrategy(others,identity).saved).toBe(false);
    expect(matchInventoryStrategy(others,{...identity,ownerEntryId:'personal'}).matches.map(entry=>entry.id)).toEqual(['personal']);
    expect(matchInventoryStrategy([{...old,personal:true,strategySlug:'16'}],identity).saved).toBe(false);
  });
  it('recognizes current IDs even if content changed, and legacy copies without collapsing duplicates', () => {
    const current = {...old,id:'current',strategySlug:'16',description:'Older wording'};
    const other = {...old,id:'another',description:'Other content'};
    const result = matchInventoryStrategy([current,old,other],identity);
    expect(result.matches.map(entry=>entry.id)).toEqual(['current','existing-profile-id']);
    expect(result.requiresConfirmation).toBe(true);
    expect(matchInventoryStrategy([current],identity).requiresConfirmation).toBe(false);
  });
});
