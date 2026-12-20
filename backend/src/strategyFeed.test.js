import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import worker from './worker.js';

// Run the actual feed, ownership and moderation queries against a local D1-shaped database.
let db;
const env = {
  ADMIN_DIDS: 'did:plc:admin',
  DB: {
    prepare(sql) {
      const query = db.prepare(sql);
      return {
        bind(...values) {
          return {
            first: () => query.get(...values),
            all: () => ({ results: query.all(...values) }),
            run: () => ({ meta: query.run(...values) }),
          };
        },
      };
    },
  },
};

beforeEach(() => {
  db = new DatabaseSync(':memory:');
  db.exec(`
    CREATE TABLE sessions (id, did, expires_at, access_token, access_token_expires_at, verified_at);
    INSERT INTO sessions (id,did,verified_at) VALUES
      ('author','did:plc:author','2026-01-01'), ('admin','did:plc:admin','2026-01-01'),
      ('other','did:plc:other','2026-01-01'), ('old','did:plc:author',NULL);
    CREATE TABLE users (did,handle,display_name,avatar_url);
    CREATE TABLE strategies (id INTEGER PRIMARY KEY, client_key, author_did, title, body, need_ids,
      contributor_name, contributor_location, created_at, updated_at TEXT, visibility,
      moderation_status, add_count INTEGER DEFAULT 0);
    CREATE TABLE strategy_needs (strategy_id INTEGER, need_id TEXT, PRIMARY KEY(strategy_id,need_id));
  `);
  const insert = db.prepare(`INSERT INTO strategies
    (id, client_key, author_did, title, need_ids, updated_at, visibility, moderation_status, add_count)
    VALUES (?, ?, 'did:plc:author', 'Test', ?, '2026-01-01 12:00:00', 'public', 'visible', ?)`);
  for (let id = 1; id <= 206; id++) {
    const need = id <= 103 ? 'rest' : 'connection';
    insert.run(id, 'copy-' + id, JSON.stringify([need]), id % 5);
    db.prepare('INSERT INTO strategy_needs VALUES (?, ?)').run(id, need);
  }
});

afterEach(() => {
  db.close();
  vi.unstubAllGlobals();
});

function call(path, account, method = 'GET', body) {
  return worker.fetch(new Request('https://backend.allneeds.app/api/' + path, {
    headers: account ? { Cookie: 'allneeds_session=' + account } : {},
    method, body: JSON.stringify(body),
  }), env);
}

async function feed(params, account) {
  const response = await call('strategies/feed?' + new URLSearchParams(params), account);
  expect(response.status).toBe(200);
  return response.json();
}

it.each(['recent', 'popular'])('pages tied %s results despite new cards', async sort => {
  const params = { need: 'rest', limit: 100, sort };
  const first = await feed(params);
  expect(first.strategies).toHaveLength(100);
  expect(first.nextCursor).toBeTruthy();
  db.exec("UPDATE strategies SET updated_at='2027-01-01', add_count=10 WHERE id=206; INSERT INTO strategy_needs VALUES(206,'rest')");
  const last = await feed({ ...params, cursor: first.nextCursor });
  expect(last.nextCursor).toBeNull();
  const ids = [...first.strategies, ...last.strategies].map(s => s.id);
  const expected = Array.from({ length: 103 }, (_, i) => 103 - i);
  if (sort === 'popular') expected.sort((a,b) => b % 5 - a % 5);
  expect(ids).toEqual(expected);
});

it('rejects invalid and cross-query cursors', async () => {
  const { nextCursor } = await feed({ limit: 2 });
  for (const params of [{ cursor: 'broken' }, { need: 'rest', cursor: nextCursor },
    { sort: 'popular', cursor: nextCursor }, { scope: 'follows', cursor: nextCursor }]) {
    expect((await call('strategies/feed?' + new URLSearchParams(params))).status).toBe(400);
  }
  expect((await feed({ limit: 100, need: 'missing' })).nextCursor).toBeNull();
});

it('rechecks moderation, follower and private visibility on subsequent pages', async () => {
  const { nextCursor } = await feed({ limit: 100 });
  db.exec(`UPDATE strategies SET moderation_status='hidden' WHERE id=106;
    UPDATE strategies SET visibility='followers' WHERE id=105;
    UPDATE strategies SET visibility='private' WHERE id=104;`);
  const later = await feed({ cursor: nextCursor, limit: 1 });
  expect(later.strategies.map(s => s.id)).toEqual([103]);
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ follows: [{ did: 'did:plc:author' }] })));
  const params = { scope: 'follows', need: 'connection', limit: 100 };
  const first = await feed(params, 'other');
  const last = await feed({ ...params, cursor: first.nextCursor }, 'other');
  expect(last.strategies.map(s => s.id)).toEqual([105]);
  expect(last.nextCursor).toBeNull();
});

it('preserves identity across owner edits, moderation, privacy changes and deletion', async () => {
  const path = 'strategies/103';
  const moderate = 'admin/strategies/103/';
  const edit = { title: 'Edited', needIds: ['rest', 'safety'] };
  for (const user of ['other', 'old']) {
    expect((await call(path, user, 'PATCH', edit)).status).toBe(403);
    expect((await call(path, user, 'DELETE')).status).toBe(403);
  }
  expect((await call(moderate + 'hide', 'author', 'POST')).status).toBe(403);
  const changed = await (await call(path, 'author', 'PATCH', edit)).json();
  expect(changed.strategy).toMatchObject({ ...edit, id: 103, clientKey: 'copy-103' });
  const visible = async () => (await feed({ need: 'safety' })).strategies.map(s => s.id);
  expect(await visible()).toEqual([103]);
  const hidden = await (await call(moderate + 'hide', 'admin', 'POST')).json();
  expect(hidden.strategy).toMatchObject({ moderationStatus: 'hidden', visibility: 'public' });
  expect(await visible()).toEqual([]);
  await call(path, 'author', 'PATCH', { visibility: 'private' });
  const restored = await (await call(moderate + 'restore', 'admin', 'POST')).json();
  expect(restored.strategy).toMatchObject({ moderationStatus: 'visible', visibility: 'private' });
  expect(await visible()).toEqual([]);
  await call(path, 'author', 'PATCH', { visibility: 'public' });
  expect(await visible()).toEqual([103]);
  expect((await call(path, 'author', 'DELETE')).status).toBe(200);
  expect(await visible()).toEqual([]);
  expect(db.prepare('SELECT * FROM strategy_needs WHERE strategy_id = 103').all()).toEqual([]);
});
