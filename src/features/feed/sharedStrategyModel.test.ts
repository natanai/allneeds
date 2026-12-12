import { describe, expect, it } from 'vitest';

import type { SharedFeedStrategy } from '../../app/appResources';
import {
  normalizeSharedStrategyNeeds,
  sharedInventoryIdentity,
  sharedStrategyAuthorName,
  sharedStrategyClientKey,
  sharedStrategyDeckSlug,
  sharedStrategyOwnerDid,
  sharedStrategySupportsNeed,
  sharedStrategyToNeedStrategy,
} from './sharedStrategyModel';

describe('shared strategy model', () => {
  it('normalizes need titles, slugs, and object references to canonical slugs', () => {
    const strategy: SharedFeedStrategy = {
      id: 42,
      needIds: ['Safety', { slug: 'clarity' }, { title: 'Safety' }],
    };
    expect(normalizeSharedStrategyNeeds(strategy)).toEqual(['safety', 'clarity']);
    expect(sharedStrategySupportsNeed(strategy, 'safety')).toBe(true);
    expect(sharedStrategySupportsNeed(strategy, 'connection')).toBe(false);
  });

  it('normalizes nullable feed attribution without changing the matching identity', () => {
    const strategy: SharedFeedStrategy = { id: 42, title: 'Rest', body: 'Take a break.', needIds: ['rest'] };
    expect(sharedInventoryIdentity({ ...strategy, contributor: null }).contributor).toBeUndefined();
    expect(sharedInventoryIdentity({ ...strategy, contributor: { name: null, location: 'Missouri' } }).contributor)
      .toEqual({ name: undefined, location: 'Missouri' });
    expect(sharedInventoryIdentity({ ...strategy, contributor: { name: 'Nat', location: null } }))
      .toMatchObject({ sourceIds: ['42', 'community-42'], title: 'Rest', description: 'Take a break.',
        needSlugs: ['rest'], contributor: { name: 'Nat', location: undefined } });
  });

  it('keeps backend identity separate from display attribution', () => {
    const strategy: SharedFeedStrategy = {
      id: '99',
      authorDid: 'did:plc:owner',
      clientKey: 'inv-owned-strategy',
      contributor: { name: 'Nat', location: 'Missouri' },
      author: { displayName: 'Person', handle: 'person.example', did: 'did:plc:nested' },
      title: 'Try the familiar thing',
      body: 'Use something familiar when that helps.',
      needIds: ['safety'],
    };
    expect(sharedStrategyOwnerDid(strategy)).toBe('did:plc:owner');
    expect(sharedStrategyClientKey(strategy)).toBe('inv-owned-strategy');
    expect(sharedStrategyAuthorName(strategy)).toBe('Nat');
    expect(sharedStrategyDeckSlug(strategy)).toBe('community-99');
    expect(sharedStrategyToNeedStrategy(strategy)).toMatchObject({
      slug: 'community-99',
      provenance: 'user',
      contributor: { name: 'Nat', location: 'Missouri' },
      supportedNeeds: [{ slug: 'safety', title: 'Safety' }],
    });
  });
});
