import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, getApiErrorMessage, isNetworkError } from './apiError.ts';
import type { Wish } from './itemsService.ts';
import type { ListSort } from './listSort.ts';
import type { ListCreatePayload, ListMetadataPatch } from './listsService.ts';

export type SyncOp =
  | {
      id: string;
      createdAt: string;
      kind: 'list.create';
      listId: string;
      list: ListCreatePayload;
    }
  | {
      id: string;
      createdAt: string;
      kind: 'list.update';
      listId: string;
      metadata: ListMetadataPatch;
    }
  | { id: string; createdAt: string; kind: 'list.delete'; listId: string }
  | {
      id: string;
      createdAt: string;
      kind: 'item.create';
      listId: string;
      itemId: string;
      name: string;
      description: string | null;
      icon?: string | null;
      gap: number;
    }
  | {
      id: string;
      createdAt: string;
      kind: 'item.update';
      listId: string;
      itemId: string;
      name?: string;
      description?: string | null;
      icon?: string | null;
      manualRating?: number | null;
    }
  | {
      id: string;
      createdAt: string;
      kind: 'item.delete';
      listId: string;
      itemId: string;
    }
  | {
      id: string;
      createdAt: string;
      kind: 'ranking.set';
      listId: string;
      itemId: string;
      gap: number;
    }
  | {
      id: string;
      createdAt: string;
      kind: 'wish.create';
      listId: string;
      wish: Wish;
    }
  | {
      id: string;
      createdAt: string;
      kind: 'wish.delete';
      listId: string;
      wishId: string;
    }
  | {
      id: string;
      createdAt: string;
      kind: 'wish.update';
      listId: string;
      wishId: string;
      icon: string | null;
    }
  | { id: string; createdAt: string; kind: 'lists.reorder'; listIds: string[] }
  | {
      id: string;
      createdAt: string;
      kind: 'user.listSort';
      listSort: ListSort;
    };

type StoredOp = SyncOp & { sent?: true };

export interface SyncStorage {
  get(key: string): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
}

export interface FlushOutcome {
  status: 'idle' | 'offline' | 'auth';
  applied: string[];
  dropped: { opId: string; message: string }[];
  refused: { opId: string; message: string }[];
  remaining: number;
}

const outboxKey = (userId: string): string => `outbox:v1:${userId}`;
const corruptOutboxKey = (userId: string): string =>
  `outbox-corrupt:v1:${userId}:${Date.now()}`;

const GENERIC_MESSAGE = "Couldn't save a pending change.";
const LIST_DELETED_MESSAGE =
  'A list you edited was deleted on another device. Your edit was discarded.';
const ITEM_DELETED_MESSAGE =
  'An item you edited was deleted on another device. Your edit was discarded.';
const ITEM_LIST_GONE_MESSAGE =
  "An item couldn't be saved because its list no longer exists.";
const WISH_LIST_GONE_MESSAGE =
  "A wishlist item couldn't be saved because its list no longer exists.";

function mergeMetadata(
  earlier: ListMetadataPatch,
  later: ListMetadataPatch
): ListMetadataPatch {
  const merged = { ...earlier };
  for (const [key, value] of Object.entries(later)) {
    if (value !== undefined) (merged as Record<string, unknown>)[key] = value;
  }
  return merged;
}

function compactStored(ops: StoredOp[]): StoredOp[] {
  return [
    ...ops.filter((op) => op.sent),
    ...compact(ops.filter((op) => !op.sent)),
  ];
}

function compact(ops: SyncOp[]): SyncOp[] {
  const result: SyncOp[] = [];
  for (const op of ops) {
    if (op.kind === 'item.update') {
      let currentOp: Extract<SyncOp, { kind: 'item.update' }> = op;
      const createIndex = result.findIndex(
        (entry) => entry.kind === 'item.create' && entry.itemId === op.itemId
      );
      const create = result[createIndex];
      if (create && create.kind === 'item.create') {
        result[createIndex] = {
          ...create,
          name: op.name ?? create.name,
          description:
            op.description === undefined ? create.description : op.description,
          icon: op.icon === undefined ? create.icon : op.icon,
        };
        if (op.manualRating === undefined) {
          continue;
        }
        currentOp = {
          ...op,
          name: undefined,
          description: undefined,
          icon: undefined,
        };
      }
      const updateIndex = result.findIndex(
        (entry) =>
          entry.kind === 'item.update' && entry.itemId === currentOp.itemId
      );
      const update = result[updateIndex];
      if (update && update.kind === 'item.update') {
        const merged: Extract<SyncOp, { kind: 'item.update' }> = {
          ...update,
          name: currentOp.name ?? update.name,
          description:
            currentOp.description === undefined
              ? update.description
              : currentOp.description,
          icon: currentOp.icon === undefined ? update.icon : currentOp.icon,
          ...(currentOp.manualRating === undefined &&
          update.manualRating === undefined
            ? {}
            : {
                manualRating:
                  currentOp.manualRating === undefined
                    ? update.manualRating
                    : currentOp.manualRating,
              }),
        };
        if (currentOp.manualRating !== undefined) {
          result.splice(updateIndex, 1);
          result.push(merged);
        } else {
          result[updateIndex] = merged;
        }
        continue;
      }
      result.push(currentOp);
      continue;
    }

    if (op.kind === 'list.update') {
      const createIndex = result.findIndex(
        (entry) => entry.kind === 'list.create' && entry.listId === op.listId
      );
      const create = result[createIndex];
      if (create && create.kind === 'list.create') {
        result[createIndex] = {
          ...create,
          list: { ...create.list, ...op.metadata },
        };
        continue;
      }
      const updateIndex = result.findIndex(
        (entry) => entry.kind === 'list.update' && entry.listId === op.listId
      );
      const update = result[updateIndex];
      if (update && update.kind === 'list.update') {
        result[updateIndex] = {
          ...update,
          metadata: mergeMetadata(update.metadata, op.metadata),
        };
        continue;
      }
      result.push(op);
      continue;
    }

    if (op.kind === 'ranking.set') {
      const updateIndex = result.findIndex(
        (entry) => entry.kind === 'item.update' && entry.itemId === op.itemId
      );
      const update = result[updateIndex];
      if (
        update &&
        update.kind === 'item.update' &&
        update.manualRating !== undefined
      ) {
        const { manualRating: _removed, ...rest } = update;
        if (
          rest.name === undefined &&
          rest.description === undefined &&
          rest.icon === undefined
        ) {
          result.splice(updateIndex, 1);
        } else {
          result[updateIndex] = rest;
        }
      }
      const rankingIndex = result.findIndex(
        (entry) => entry.kind === 'ranking.set' && entry.itemId === op.itemId
      );
      const ranking = result[rankingIndex];
      if (ranking && ranking.kind === 'ranking.set') {
        result[rankingIndex] = { ...ranking, gap: op.gap };
        continue;
      }
      result.push(op);
      continue;
    }

    if (op.kind === 'item.delete') {
      const pendingCreate = result.some(
        (entry) => entry.kind === 'item.create' && entry.itemId === op.itemId
      );
      const kept = result.filter(
        (entry) =>
          !(
            (entry.kind === 'item.update' ||
              entry.kind === 'ranking.set' ||
              entry.kind === 'item.create' ||
              entry.kind === 'item.delete') &&
            entry.itemId === op.itemId
          )
      );
      result.length = 0;
      result.push(...kept);
      if (!pendingCreate) result.push(op);
      continue;
    }

    if (op.kind === 'list.delete') {
      const pendingCreate = result.some(
        (entry) => entry.kind === 'list.create' && entry.listId === op.listId
      );
      const kept = result.filter(
        (entry) => !('listId' in entry) || entry.listId !== op.listId
      );
      result.length = 0;
      result.push(...kept);
      if (!pendingCreate) result.push(op);
      continue;
    }

    if (op.kind === 'lists.reorder' || op.kind === 'user.listSort') {
      const kept = result.filter((entry) => entry.kind !== op.kind);
      result.length = 0;
      result.push(...kept, op);
      continue;
    }

    if (op.kind === 'wish.update') {
      const createIndex = result.findIndex(
        (entry) =>
          entry.kind === 'wish.create' && entry.wish.wish_id === op.wishId
      );
      const create = result[createIndex];
      if (create && create.kind === 'wish.create') {
        result[createIndex] = {
          ...create,
          wish: { ...create.wish, icon: op.icon },
        };
        continue;
      }
      const updateIndex = result.findIndex(
        (entry) => entry.kind === 'wish.update' && entry.wishId === op.wishId
      );
      const update = result[updateIndex];
      if (update && update.kind === 'wish.update') {
        result[updateIndex] = { ...update, icon: op.icon };
        continue;
      }
    }

    if (op.kind === 'wish.delete') {
      const pendingCreate = result.some(
        (entry) =>
          entry.kind === 'wish.create' && entry.wish.wish_id === op.wishId
      );
      const kept = result.filter(
        (entry) =>
          !(
            (entry.kind === 'wish.update' && entry.wishId === op.wishId) ||
            (entry.kind === 'wish.create' && entry.wish.wish_id === op.wishId)
          )
      );
      result.length = 0;
      result.push(...kept);
      if (!pendingCreate) result.push(op);
      continue;
    }

    result.push(op);
  }
  return result;
}

function notFoundMessage(op: SyncOp): string | null {
  if (op.kind === 'list.update') return LIST_DELETED_MESSAGE;
  if (op.kind === 'item.update') return ITEM_DELETED_MESSAGE;
  if (op.kind === 'item.create') return ITEM_LIST_GONE_MESSAGE;
  if (op.kind === 'wish.create') return WISH_LIST_GONE_MESSAGE;
  return null;
}

function withoutCoverKeys<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return value;
  }
  const {
    cover: _cover,
    cover_photo: _photo,
    ...rest
  } = value as Record<string, unknown>;
  return rest as T;
}

function stripCovers(op: SyncOp): SyncOp {
  if (!op || typeof op !== 'object') return op;
  if (op.kind === 'list.create') {
    return { ...op, list: withoutCoverKeys(op.list) };
  }
  if (op.kind === 'list.update') {
    return { ...op, metadata: withoutCoverKeys(op.metadata) };
  }
  return op;
}

function withGap(op: SyncOp): SyncOp {
  return op?.kind === 'item.create' && typeof op.gap !== 'number'
    ? { ...op, gap: 0 }
    : op;
}

function parseOps(raw: string | null): StoredOp[] | null {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? (parsed as StoredOp[]).filter(Boolean).map(stripCovers).map(withGap)
      : null;
  } catch {
    return null;
  }
}

function withoutSent({ sent: _sent, ...op }: StoredOp): SyncOp {
  return op as SyncOp;
}

function createSerializer(): <T>(work: () => Promise<T>) => Promise<T> {
  let tail: Promise<unknown> = Promise.resolve();
  return (work) => {
    const run = tail.then(work, work);
    tail = run.catch(() => undefined);
    return run;
  };
}

export const asyncStorageSyncBackend: SyncStorage = {
  get: (key) => AsyncStorage.getItem(key),
  set: (key, value) => AsyncStorage.setItem(key, value),
};

export interface SyncQueue {
  enqueue(op: SyncOp): Promise<number>;
  count(): Promise<number>;
  flush(): Promise<FlushOutcome>;
}

export function createSyncQueue(options: {
  userId: string;
  storage: SyncStorage;
  applyOp: (op: SyncOp, token: string) => Promise<void>;
  getToken: () => string | null;
  renewToken?: () => Promise<string | null>;
}): SyncQueue {
  const { userId, storage, applyOp, getToken, renewToken } = options;
  const withStorage = createSerializer();
  const oneFlush = createSerializer();

  const writeOps = (ops: StoredOp[]): Promise<void> =>
    storage.set(outboxKey(userId), JSON.stringify(ops));

  const readOps = async (): Promise<StoredOp[]> => {
    const raw = await storage.get(outboxKey(userId));
    const ops = parseOps(raw);
    if (ops) return ops;
    await storage.set(corruptOutboxKey(userId), raw ?? '');
    await writeOps([]);
    return [];
  };

  const count = (): Promise<number> =>
    withStorage(async () => (await readOps()).length);

  const takeNext = (tried: Set<string>): Promise<SyncOp | null> =>
    withStorage(async () => {
      const ops = await readOps();
      const next = ops.find((op) => !tried.has(op.id));
      if (!next) return null;
      await writeOps(
        ops.map((op) => (op.id === next.id ? { ...op, sent: true } : op))
      );
      return withoutSent(next);
    });

  const remove = (id: string): Promise<void> =>
    withStorage(async () =>
      writeOps((await readOps()).filter((op) => op.id !== id))
    );

  const release = (id: string): Promise<void> =>
    withStorage(async () =>
      writeOps(
        (await readOps()).map((op) => (op.id === id ? withoutSent(op) : op))
      )
    );

  const replay = async (): Promise<FlushOutcome> => {
    const applied: string[] = [];
    const dropped: { opId: string; message: string }[] = [];
    const refused: { opId: string; message: string }[] = [];
    const finish = async (
      status: FlushOutcome['status']
    ): Promise<FlushOutcome> => ({
      status,
      applied,
      dropped,
      refused,
      remaining: await count(),
    });

    let token = getToken();
    if (!token) return finish((await count()) > 0 ? 'auth' : 'idle');

    const tried = new Set<string>();
    const refusedCreateIds = new Set<string>();
    let renewed = false;

    for (;;) {
      const op = await takeNext(tried);
      if (!op) return finish('idle');
      tried.add(op.id);

      let error: unknown;
      try {
        await applyOp(op, token);
      } catch (caught) {
        error = caught ?? new Error(GENERIC_MESSAGE);
      }
      if (!error) {
        applied.push(op.id);
        await remove(op.id);
        continue;
      }

      const status = error instanceof ApiError ? error.status : null;
      const blocked =
        ('listId' in op && refusedCreateIds.has(op.listId)) ||
        ((op.kind === 'item.update' || op.kind === 'ranking.set') &&
          refusedCreateIds.has(op.itemId));
      if (isNetworkError(error) || (status !== null && status >= 500)) {
        if (blocked) await release(op.id);
        return finish('offline');
      }

      if (status === 401) {
        await release(op.id);
        const fresh = renewed ? null : await renewToken?.();
        if (!fresh) return finish('auth');
        renewed = true;
        token = fresh;
        tried.delete(op.id);
        continue;
      }
      if (blocked) {
        await release(op.id);
        continue;
      }
      if (status === 404 && op.kind !== 'list.create') {
        const message = notFoundMessage(op);
        if (message) dropped.push({ opId: op.id, message });
        if (op.kind !== 'item.create' && op.kind !== 'wish.create')
          applied.push(op.id);
        await remove(op.id);
        continue;
      }
      if (status === 409) {
        dropped.push({
          opId: op.id,
          message: getApiErrorMessage(error, GENERIC_MESSAGE),
        });
        await remove(op.id);
        continue;
      }
      await release(op.id);
      if (status !== 422) return finish('offline');
      refused.push({
        opId: op.id,
        message: getApiErrorMessage(error, GENERIC_MESSAGE),
      });
      if (op.kind === 'item.create') refusedCreateIds.add(op.itemId);
      if (op.kind === 'list.create') refusedCreateIds.add(op.listId);
    }
  };

  return {
    enqueue: (op: SyncOp): Promise<number> =>
      withStorage(async () => {
        const next = compactStored([...(await readOps()), op]);
        await writeOps(next);
        return next.length;
      }),
    count,
    flush: () => oneFlush(replay),
  };
}

export async function pendingOps(
  userId: string,
  storage: SyncStorage = asyncStorageSyncBackend
): Promise<SyncOp[]> {
  const raw = await storage.get(outboxKey(userId)).catch(() => null);
  return (parseOps(raw) ?? []).map(withoutSent);
}
