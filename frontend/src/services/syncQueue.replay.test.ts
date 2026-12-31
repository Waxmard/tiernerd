import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError, NetworkError } from './apiError.ts';
import {
  createSyncQueue,
  pendingOps,
  type SyncOp,
  type SyncStorage,
} from './syncQueue.ts';

const USER = 'user-1';
const NOW = '2026-01-01T00:00:00.000Z';

const memoryStorage = (): SyncStorage & { map: Map<string, string> } => {
  const map = new Map<string, string>();
  return {
    map,
    get: async (key) => map.get(key) ?? null,
    set: async (key, value) => {
      map.set(key, value);
    },
  };
};

const itemCreate = (id: string, itemId: string, name = 'Alpha'): SyncOp => ({
  id,
  createdAt: NOW,
  kind: 'item.create',
  listId: 'list-1',
  itemId,
  name,
  description: null,
  gap: 0,
});

const itemDelete = (id: string, itemId: string): SyncOp => ({
  id,
  createdAt: NOW,
  kind: 'item.delete',
  listId: 'list-1',
  itemId,
});

const itemUpdate = (id: string, itemId: string, name?: string): SyncOp => ({
  id,
  createdAt: NOW,
  kind: 'item.update',
  listId: 'list-1',
  itemId,
  name,
});

const wishCreate = (id: string, wishId: string, listId = 'list-1'): SyncOp => ({
  id,
  createdAt: NOW,
  kind: 'wish.create',
  listId,
  wish: {
    wish_id: wishId,
    list_id: listId,
    name: wishId,
    description: null,
    icon: null,
    created_at: NOW,
  },
});

const makeQueue = (
  applyOp: (op: SyncOp, token: string) => Promise<void>,
  token: string | null = 'token'
) => {
  const storage = memoryStorage();
  const queue = createSyncQueue({
    userId: USER,
    storage,
    applyOp,
    getToken: () => token,
  });
  return { queue, storage };
};

test('a new item whose list is gone is dropped and later changes still sync', async () => {
  const { queue } = makeQueue(async (op) => {
    if (op.id === '1') throw new ApiError(404, 'Not Found');
  });
  await queue.enqueue(itemCreate('1', 'a'));
  await queue.enqueue(itemDelete('2', 'b'));

  const outcome = await queue.flush();

  assert.deepEqual(outcome.applied, ['2']);
  assert.deepEqual(
    outcome.dropped.map((entry) => entry.opId),
    ['1']
  );
  assert.equal(await queue.count(), 0);
});

test('edits after a lost reply are sent separately from the create', async () => {
  let online = false;
  const seen: string[] = [];
  const { queue } = makeQueue(async (op) => {
    if (!online) throw new NetworkError();
    seen.push(op.kind);
  });
  await queue.enqueue(itemCreate('1', 'a'));
  await queue.enqueue(wishCreate('2', 'w'));
  await queue.flush();
  await queue.enqueue(itemUpdate('3', 'a', 'Renamed'));
  await queue.enqueue(itemDelete('4', 'a'));
  online = true;
  await queue.flush();

  assert.deepEqual(seen, ['item.create', 'wish.create', 'item.delete']);
});

test('a rename after a lost reply is not folded into the create', async () => {
  let online = false;
  const seen: string[] = [];
  const { queue } = makeQueue(async (op) => {
    if (!online) throw new NetworkError();
    seen.push(op.kind);
  });
  await queue.enqueue(itemCreate('1', 'a'));
  await queue.flush();
  await queue.enqueue(itemUpdate('2', 'a', 'Renamed'));
  online = true;
  await queue.flush();

  assert.deepEqual(seen, ['item.create', 'item.update']);
});

test('editing a refused create still repairs it', async () => {
  const names: string[] = [];
  const { queue } = makeQueue(async (op) => {
    if (op.kind !== 'item.create') return;
    names.push(op.name);
    if (op.name === 'Bad') throw new ApiError(422, 'Unprocessable');
  });
  await queue.enqueue(itemCreate('1', 'a', 'Bad'));
  await queue.flush();
  await queue.enqueue(itemUpdate('2', 'a', 'Good'));
  await queue.flush();

  assert.deepEqual(names, ['Bad', 'Good']);
  assert.equal(await queue.count(), 0);
});

test('a change made during a request is stored at once and then sent', async () => {
  const seen: string[] = [];
  let during: string[] = [];
  const { queue, storage } = makeQueue(async (op) => {
    seen.push(op.id);
    if (op.id !== '1') return;
    await queue.enqueue(itemUpdate('2', 'a', 'Renamed'));
    during = (await pendingOps(USER, storage)).map((entry) => entry.id);
  });
  await queue.enqueue(itemCreate('1', 'a'));

  await queue.flush();

  assert.deepEqual(during, ['1', '2']);
  assert.deepEqual(seen, ['1', '2']);
});

test('a read failure rejects without overwriting the queue', async () => {
  let writes = 0;
  const queue = createSyncQueue({
    userId: USER,
    storage: {
      get: async () => {
        throw new Error('disk');
      },
      set: async () => {
        writes += 1;
      },
    },
    applyOp: async () => undefined,
    getToken: () => 'token',
  });

  await assert.rejects(queue.enqueue(itemCreate('1', 'a')), /disk/);
  assert.equal(writes, 0);
});

test('a corrupt queue is backed up before being reset', async () => {
  const { queue, storage } = makeQueue(async () => undefined);
  storage.map.set(`outbox:v1:${USER}`, '{broken');

  await queue.enqueue(itemCreate('1', 'a'));

  const backup = [...storage.map.keys()].find((key) =>
    key.startsWith('outbox-corrupt:v1:')
  );
  assert.equal(storage.map.get(backup ?? ''), '{broken');
  assert.equal(await queue.count(), 1);
});

test('a rejected token is renewed once and the change retried', async () => {
  const storage = memoryStorage();
  const tokens: string[] = [];
  let renewals = 0;
  let fresh = 'new';
  const queue = createSyncQueue({
    userId: USER,
    storage,
    applyOp: async (_op, token) => {
      tokens.push(token);
      if (token !== 'new') throw new ApiError(401, 'Unauthorized');
    },
    getToken: () => 'old',
    renewToken: async () => {
      renewals += 1;
      return fresh;
    },
  });
  await queue.enqueue(itemCreate('1', 'a'));
  assert.deepEqual((await queue.flush()).applied, ['1']);
  assert.deepEqual(tokens, ['old', 'new']);

  fresh = 'still-bad';
  await queue.enqueue(itemCreate('2', 'b'));
  const outcome = await queue.flush();

  assert.equal(outcome.status, 'auth');
  assert.equal(outcome.remaining, 1);
  assert.equal(renewals, 2);
});
