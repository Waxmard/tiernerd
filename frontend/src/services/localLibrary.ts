import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeItemName } from './itemNames.ts';
import type { Item, Wish } from './itemsService.ts';
import { applyListOrder } from './listSort.ts';
import {
  enqueueListCacheWrite,
  type ListView,
  listItemsCacheKey,
  listsCacheKey,
  listViewKey,
  listWishesCacheKey,
  parseCachedListItems,
  parseCachedLists,
  parseCachedWishes,
  sortListsByRecency,
} from './listsCache.ts';
import type {
  ListMetadata,
  ListMetadataPatch,
  ListSimple,
} from './listsService.ts';
import { computeScores } from './rankingEngine.ts';
import type { SyncOp } from './syncQueue.ts';
export interface LocalCacheStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

type SummaryPatch = ListMetadataPatch & {
  updated_at?: string;
  item_count?: number;
};

function rescoreItems(items: Item[], nowIso: string): Item[] {
  const scores = computeScores(items.map((item) => item.manual_rating));
  return items.map((item, index) => ({
    ...item,
    rating: scores[index] ?? 0,
    updated_at: nowIso,
  }));
}

function insertAt(
  others: Item[],
  item: Item,
  index: number,
  nowIso: string
): Item[] {
  const at = Math.max(0, Math.min(index, others.length));
  return rescoreItems(
    [
      ...others.slice(0, at),
      { ...item, manual_rating: null, updated_at: nowIso },
      ...others.slice(at),
    ],
    nowIso
  );
}

export function reconcileListItems(
  listId: string,
  serverItems: Item[],
  cachedItems: Item[],
  ops: SyncOp[]
): Item[] {
  const listOps = ops.filter(
    (op) =>
      'listId' in op &&
      op.listId === listId &&
      (op.kind === 'item.create' ||
        op.kind === 'item.update' ||
        op.kind === 'item.delete' ||
        op.kind === 'ranking.set')
  );
  if (listOps.length === 0) return serverItems;
  let items = [...serverItems];
  for (const op of listOps) {
    if (op.kind === 'item.create') {
      const normalized = normalizeItemName(op.name);
      if (
        items.some(
          (entry) =>
            entry.item_id === op.itemId ||
            normalizeItemName(entry.name) === normalized
        )
      ) {
        continue;
      }
      const created = cachedItems.find(
        (entry) => entry.item_id === op.itemId
      ) ?? {
        item_id: op.itemId,
        list_id: listId,
        name: op.name,
        description: op.description,
        icon: op.icon ?? null,
        rating: 0,
        manual_rating: null,
        position: 'pending',
        created_at: op.createdAt,
        updated_at: op.createdAt,
      };
      items = insertAt(items, created, items.length - op.gap, op.createdAt);
      continue;
    }
    if (op.kind === 'item.update') {
      const previous = items.find((entry) => entry.item_id === op.itemId);
      if (!previous) continue;
      const updated: Item = {
        ...previous,
        ...(op.name !== undefined ? { name: op.name } : {}),
        ...(op.description !== undefined
          ? { description: op.description }
          : {}),
        ...(op.icon !== undefined ? { icon: op.icon } : {}),
        ...(op.manualRating !== undefined
          ? { manual_rating: op.manualRating }
          : {}),
        updated_at: op.createdAt,
      };
      const next = items.map((entry) =>
        entry.item_id === op.itemId ? updated : entry
      );
      items =
        op.manualRating !== undefined ? rescoreItems(next, op.createdAt) : next;
      continue;
    }
    if (op.kind === 'item.delete') {
      const removed = items.find((entry) => entry.item_id === op.itemId);
      if (!removed) continue;
      const remaining = items.filter((entry) => entry.item_id !== op.itemId);
      items = rescoreItems(remaining, op.createdAt);
      continue;
    }
    if (op.kind === 'ranking.set') {
      const target =
        items.find((entry) => entry.item_id === op.itemId) ??
        cachedItems.find((entry) => entry.item_id === op.itemId);
      if (!target) continue;
      const others = items.filter((entry) => entry.item_id !== op.itemId);
      items = insertAt(others, target, others.length - op.gap, op.createdAt);
    }
  }
  return items;
}

export function reconcileLists(
  serverLists: ListSimple[],
  cachedLists: ListSimple[],
  ops: SyncOp[]
): ListSimple[] {
  if (ops.length === 0) return sortListsByRecency(serverLists);
  let lists = [...serverLists];
  for (const op of ops) {
    if (op.kind === 'list.create') {
      if (lists.some((entry) => entry.list_id === op.listId)) continue;
      const created = cachedLists.find(
        (entry) => entry.list_id === op.listId
      ) ?? {
        list_id: op.listId,
        title: op.list.title,
        description: op.list.description ?? null,
        icon: op.list.icon ?? null,
        ranking_mode: op.list.ranking_mode ?? 'score',
        created_at: op.createdAt,
        updated_at: op.createdAt,
        item_count: 0,
        position: null,
      };
      lists = [...lists, created];
      continue;
    }
    if (op.kind === 'lists.reorder') {
      lists = applyListOrder(lists, op.listIds);
      continue;
    }
    if (op.kind === 'list.delete') {
      lists = lists.filter((entry) => entry.list_id !== op.listId);
      continue;
    }
    if (op.kind === 'list.update') {
      const target = lists.find((entry) => entry.list_id === op.listId);
      if (!target) continue;
      const updated: ListSimple = {
        ...target,
        ...op.metadata,
        updated_at:
          Date.parse(op.createdAt) > Date.parse(target.updated_at)
            ? op.createdAt
            : target.updated_at,
      };
      lists = lists.map((entry) =>
        entry.list_id === op.listId ? updated : entry
      );
      continue;
    }
    if (
      op.kind === 'item.create' ||
      op.kind === 'item.update' ||
      op.kind === 'item.delete' ||
      op.kind === 'ranking.set'
    ) {
      const target = lists.find((entry) => entry.list_id === op.listId);
      if (!target) continue;
      const cached = cachedLists.find((entry) => entry.list_id === op.listId);
      const itemCount =
        (op.kind === 'item.create' || op.kind === 'item.delete') && cached
          ? cached.item_count
          : target.item_count;
      const updated: ListSimple = {
        ...target,
        item_count: itemCount,
        updated_at:
          Date.parse(op.createdAt) > Date.parse(target.updated_at)
            ? op.createdAt
            : target.updated_at,
      };
      lists = lists.map((entry) =>
        entry.list_id === op.listId ? updated : entry
      );
    }
  }
  return sortListsByRecency(lists);
}

export function reconcileListMetadata(
  list: ListMetadata,
  cachedLists: ListSimple[],
  ops: SyncOp[]
): ListMetadata {
  const listOps = ops.filter(
    (op) => 'listId' in op && op.listId === list.list_id
  );
  if (listOps.length === 0) return list;
  const reconciled = reconcileLists(
    [{ ...list, item_count: 0 }],
    cachedLists,
    listOps
  )[0];
  if (!reconciled) return list;
  const { item_count: _ignored, ...metadata } = reconciled;
  return metadata;
}

export function reconcileWishes(
  listId: string,
  serverWishes: Wish[],
  ops: SyncOp[]
): Wish[] {
  let wishes = serverWishes;
  for (const op of ops) {
    if (op.kind === 'wish.create' && op.listId === listId) {
      const name = normalizeItemName(op.wish.name);
      const present = wishes.some(
        (wish) =>
          wish.wish_id === op.wish.wish_id ||
          normalizeItemName(wish.name) === name
      );
      if (!present) wishes = [op.wish, ...wishes];
    } else if (op.kind === 'wish.delete' && op.listId === listId) {
      wishes = wishes.filter((wish) => wish.wish_id !== op.wishId);
    } else if (op.kind === 'wish.update' && op.listId === listId) {
      wishes = wishes.map((wish) =>
        wish.wish_id === op.wishId ? { ...wish, icon: op.icon } : wish
      );
    }
  }
  return wishes;
}

export function createLocalLibrary(storage: LocalCacheStorage) {
  const readItems = async (userId: string, listId: string): Promise<Item[]> =>
    parseCachedListItems(
      await storage
        .getItem(listItemsCacheKey(userId, listId))
        .catch(() => null),
      listId
    ) ?? [];

  const writeItems = async (
    userId: string,
    listId: string,
    items: Item[]
  ): Promise<void> => {
    const key = listItemsCacheKey(userId, listId);
    await enqueueListCacheWrite(key, () =>
      storage.setItem(key, JSON.stringify(items))
    );
  };

  const readWishes = async (userId: string, listId: string): Promise<Wish[]> =>
    parseCachedWishes(
      await storage
        .getItem(listWishesCacheKey(userId, listId))
        .catch(() => null),
      listId
    ) ?? [];

  const writeWishes = async (
    userId: string,
    listId: string,
    wishes: Wish[]
  ): Promise<void> => {
    const key = listWishesCacheKey(userId, listId);
    await enqueueListCacheWrite(key, () =>
      storage.setItem(key, JSON.stringify(wishes))
    );
  };

  const patchSummary = async (
    userId: string,
    listId: string,
    patch: SummaryPatch
  ): Promise<void> => {
    const key = listsCacheKey(userId);
    await enqueueListCacheWrite(key, async () => {
      const lists =
        parseCachedLists(await storage.getItem(key).catch(() => null)) ?? [];
      const target = lists.find((list) => list.list_id === listId);
      if (!target) return;
      await storage.setItem(
        key,
        JSON.stringify(
          sortListsByRecency([
            ...lists.filter((list) => list.list_id !== listId),
            { ...target, ...patch },
          ])
        )
      );
    });
  };

  return {
    applyLocalListCreate: async (
      userId: string,
      list: ListSimple
    ): Promise<void> => {
      const itemsKey = listItemsCacheKey(userId, list.list_id);
      await enqueueListCacheWrite(itemsKey, async () => {
        const existing = await storage.getItem(itemsKey).catch(() => null);
        if (existing === null) await storage.setItem(itemsKey, '[]');
      });
      const key = listsCacheKey(userId);
      await enqueueListCacheWrite(key, async () => {
        const lists =
          parseCachedLists(await storage.getItem(key).catch(() => null)) ?? [];
        await storage.setItem(
          key,
          JSON.stringify(
            sortListsByRecency([
              ...lists.filter((entry) => entry.list_id !== list.list_id),
              list,
            ])
          )
        );
      });
    },

    applyLocalListUpdate: async (
      userId: string,
      listId: string,
      metadata: ListMetadataPatch,
      updatedAt: string
    ): Promise<void> => {
      await patchSummary(userId, listId, {
        ...metadata,
        updated_at: updatedAt,
      });
    },

    applyLocalListDelete: async (
      userId: string,
      listId: string
    ): Promise<void> => {
      const itemsKey = listItemsCacheKey(userId, listId);
      const wishesKey = listWishesCacheKey(userId, listId);
      const key = listsCacheKey(userId);
      await enqueueListCacheWrite(itemsKey, () => storage.removeItem(itemsKey));
      await enqueueListCacheWrite(wishesKey, () =>
        storage.removeItem(wishesKey)
      );
      const viewKey = listViewKey(userId, listId);
      await enqueueListCacheWrite(viewKey, () => storage.removeItem(viewKey));
      await enqueueListCacheWrite(key, async () => {
        const lists =
          parseCachedLists(await storage.getItem(key).catch(() => null)) ?? [];
        await storage.setItem(
          key,
          JSON.stringify(lists.filter((list) => list.list_id !== listId))
        );
      });
    },

    applyLocalListOrder: async (
      userId: string,
      listIds: string[]
    ): Promise<void> => {
      const key = listsCacheKey(userId);
      await enqueueListCacheWrite(key, async () => {
        const lists =
          parseCachedLists(await storage.getItem(key).catch(() => null)) ?? [];
        await storage.setItem(
          key,
          JSON.stringify(applyListOrder(lists, listIds))
        );
      });
    },

    applyLocalItemCreate: async (
      userId: string,
      listId: string,
      item: Item,
      insertIndexBestFirst: number
    ): Promise<void> => {
      const others = (await readItems(userId, listId)).filter(
        (entry) => entry.item_id !== item.item_id
      );
      const items = insertAt(
        others,
        item,
        insertIndexBestFirst,
        item.updated_at
      );
      await writeItems(userId, listId, items);
      await patchSummary(userId, listId, {
        item_count: items.length,
        updated_at: item.updated_at,
      });
    },

    applyLocalItemUpdate: async (
      userId: string,
      listId: string,
      item: Item
    ): Promise<void> => {
      const existing = await readItems(userId, listId);
      const previous = existing.find((entry) => entry.item_id === item.item_id);
      const next = existing.map((entry) =>
        entry.item_id === item.item_id ? item : entry
      );
      const items =
        previous?.manual_rating !== item.manual_rating
          ? rescoreItems(next, item.updated_at)
          : next;
      await writeItems(userId, listId, items);
      await patchSummary(userId, listId, { updated_at: item.updated_at });
    },

    applyLocalItemIcon: async (
      userId: string,
      listId: string,
      itemId: string,
      icon: string | null,
      updatedAt: string
    ): Promise<void> => {
      const existing = await readItems(userId, listId);
      if (!existing.some((entry) => entry.item_id === itemId)) return;
      await writeItems(
        userId,
        listId,
        existing.map((entry) =>
          entry.item_id === itemId
            ? { ...entry, icon, updated_at: updatedAt }
            : entry
        )
      );
      await patchSummary(userId, listId, { updated_at: updatedAt });
    },

    applyLocalItemDelete: async (
      userId: string,
      listId: string,
      itemId: string
    ): Promise<void> => {
      const current = await readItems(userId, listId);
      const removed = current.find((item) => item.item_id === itemId);
      const remaining = current.filter((item) => item.item_id !== itemId);
      const nowIso = new Date().toISOString();
      const items = removed ? rescoreItems(remaining, nowIso) : remaining;
      await writeItems(userId, listId, items);
      await patchSummary(userId, listId, {
        item_count: items.length,
        updated_at: nowIso,
      });
    },

    applyLocalRanking: async (
      userId: string,
      listId: string,
      item: Item,
      insertIndexBestFirst: number
    ): Promise<void> => {
      const all = await readItems(userId, listId);
      const cached = all.find((entry) => entry.item_id === item.item_id);
      const others = all.filter((entry) => entry.item_id !== item.item_id);
      const nowIso = new Date().toISOString();
      const next = insertAt(
        others,
        { ...(cached ?? item), position: 'pending' },
        insertIndexBestFirst,
        nowIso
      );
      await writeItems(userId, listId, next);
      await patchSummary(userId, listId, { updated_at: nowIso });
    },

    readWishes,
    writeWishes,

    applyLocalWishCreate: async (userId: string, wish: Wish): Promise<void> => {
      const others = (await readWishes(userId, wish.list_id)).filter(
        (entry) => entry.wish_id !== wish.wish_id
      );
      await writeWishes(userId, wish.list_id, [wish, ...others]);
    },

    applyLocalWishDelete: async (
      userId: string,
      listId: string,
      wishId: string
    ): Promise<void> => {
      const wishes = await readWishes(userId, listId);
      await writeWishes(
        userId,
        listId,
        wishes.filter((entry) => entry.wish_id !== wishId)
      );
    },

    applyLocalWishIcon: async (
      userId: string,
      listId: string,
      wishId: string,
      icon: string | null
    ): Promise<void> => {
      const wishes = await readWishes(userId, listId);
      if (!wishes.some((entry) => entry.wish_id === wishId)) return;
      await writeWishes(
        userId,
        listId,
        wishes.map((entry) =>
          entry.wish_id === wishId ? { ...entry, icon } : entry
        )
      );
    },

    readListView: async (userId: string, listId: string): Promise<ListView> =>
      (await storage.getItem(listViewKey(userId, listId)).catch(() => null)) ===
      'wishlist'
        ? 'wishlist'
        : 'ranked',

    writeListView: async (
      userId: string,
      listId: string,
      view: ListView
    ): Promise<void> => {
      const key = listViewKey(userId, listId);
      await enqueueListCacheWrite(key, () =>
        view === 'wishlist'
          ? storage.setItem(key, 'wishlist')
          : storage.removeItem(key)
      );
    },
  };
}

export const localLibrary = createLocalLibrary(AsyncStorage);
