import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Wish } from './itemsService.ts';
import {
  createLocalLibrary,
  type LocalCacheStorage,
  reconcileWishes,
} from './localLibrary.ts';
import type { SyncOp } from './syncQueue.ts';

const USER = 'user-1';
const LIST = 'list-1';

const memoryStorage = (): LocalCacheStorage => {
  const map = new Map<string, string>();
  return {
    getItem: async (key) => map.get(key) ?? null,
    setItem: async (key, value) => {
      map.set(key, value);
    },
    removeItem: async (key) => {
      map.delete(key);
    },
  };
};

const wish = (wishId: string, name = wishId): Wish => ({
  wish_id: wishId,
  list_id: LIST,
  name,
  description: null,
  icon: null,
  created_at: '2026-01-01T00:00:00.000Z',
});

const wishCreateOp = (opId: string, entry: Wish, listId = LIST): SyncOp => ({
  id: opId,
  createdAt: '2026-01-02T00:00:00.000Z',
  kind: 'wish.create',
  listId,
  wish: entry,
});

test('a wishlist never saved on the device is told apart from an empty one', async () => {
  const library = createLocalLibrary(memoryStorage());
  await library.applyLocalWishCreate(USER, wish('a', 'Dune'));
  assert.equal(await library.readWishes(USER, LIST), null);

  await library.applyLocalListCreate(USER, {
    list_id: LIST,
    title: 'Fresh',
    description: null,
    icon: null,
    item_count: 0,
    ranking_mode: 'score',
    position: null,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
  });
  assert.deepEqual(await library.readWishes(USER, LIST), []);
});

test('wish creates are newest first, replace the same id, and deletes remove them', async () => {
  const library = createLocalLibrary(memoryStorage());

  await library.writeWishes(USER, LIST, []);
  await library.applyLocalWishCreate(USER, wish('a', 'Dune'));
  await library.applyLocalWishCreate(USER, wish('b', 'Tenet'));
  await library.applyLocalWishCreate(USER, wish('a', 'Dune'));
  assert.deepEqual(
    (await library.readWishes(USER, LIST))?.map((entry) => entry.wish_id),
    ['a', 'b']
  );

  await library.applyLocalWishDelete(USER, LIST, 'a');
  assert.deepEqual(
    (await library.readWishes(USER, LIST))?.map((entry) => entry.wish_id),
    ['b']
  );
});

test('reconcileWishes prepends pending creates, skips names the server has, and applies pending deletes', () => {
  const server = [wish('s1', 'Dune'), wish('s2', 'Tenet')];
  const ops: SyncOp[] = [
    wishCreateOp('op-1', wish('p1', 'Arrival')),
    wishCreateOp('op-2', wish('p2', ' dune ')),
    wishCreateOp('op-3', wish('p3', 'Other'), 'list-2'),
    {
      id: 'op-4',
      createdAt: '2026-01-02T00:00:00.000Z',
      kind: 'wish.delete',
      listId: LIST,
      wishId: 's2',
    },
  ];

  assert.deepEqual(
    reconcileWishes(LIST, server, ops).map((entry) => entry.name),
    ['Arrival', 'Dune']
  );
  assert.deepEqual(reconcileWishes(LIST, server, []), server);
});

test('reconcileWishes applies a pending wish.update icon', () => {
  const ops: SyncOp[] = [
    {
      id: 'op-1',
      createdAt: '2026-01-02T00:00:00.000Z',
      kind: 'wish.update',
      listId: LIST,
      wishId: 's1',
      icon: '📚',
    },
  ];

  assert.deepEqual(
    reconcileWishes(LIST, [wish('s1', 'Dune'), wish('s2', 'Tenet')], ops).map(
      (entry) => entry.icon
    ),
    ['📚', null]
  );
});

test('applyLocalWishIcon updates the cached entry and ignores unknown ids', async () => {
  const library = createLocalLibrary(memoryStorage());
  await library.writeWishes(USER, LIST, [wish('a', 'Dune')]);

  await library.applyLocalWishIcon(USER, LIST, 'a', '📚');
  await library.applyLocalWishIcon(USER, LIST, 'missing', '🍕');

  assert.deepEqual(
    (await library.readWishes(USER, LIST))?.map((entry) => entry.icon),
    ['📚']
  );
});

test('list view defaults to ranked, remembers wishlist, and resets on list delete', async () => {
  const library = createLocalLibrary(memoryStorage());
  assert.equal(await library.readListView(USER, LIST), 'ranked');

  await library.writeListView(USER, LIST, 'wishlist');
  assert.equal(await library.readListView(USER, LIST), 'wishlist');
  assert.equal(await library.readListView(USER, 'list-2'), 'ranked');

  await library.applyLocalListDelete(USER, LIST);
  assert.equal(await library.readListView(USER, LIST), 'ranked');
});
