import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNotify } from '../providers/NotificationProvider';
import { useSync } from '../providers/SyncProvider';
import { duplicateItemName, normalizeItemName } from '../services/itemNames';
import { type Item, itemsService, type Wish } from '../services/itemsService';
import { localLibrary, reconcileWishes } from '../services/localLibrary';
import { pendingOps } from '../services/syncQueue';
import { newId } from '../utils/id';
import type { ItemFormDraft } from './itemWorkspaceTypes';

const AUTH_ERROR = 'Authentication required';
const DUPLICATE_WISH_ERROR = 'This is already on your wishlist.';

export function useWishlist({
  userId,
  token,
  listId,
  items,
}: {
  userId: string | null;
  token: string | null;
  listId: string;
  items: Item[];
}): {
  wishes: Wish[];
  saveWish: (draft: ItemFormDraft) => Promise<string | null>;
  removeWish: (wish: Wish) => Promise<void>;
} {
  const { mutate, isOffline, lastSyncedAt } = useSync();
  const notify = useNotify();
  const [stored, setStored] = useState<Wish[]>([]);

  const load = useCallback(
    async (isActive: () => boolean) => {
      if (!userId) return;
      const cached = await localLibrary.readWishes(userId, listId);
      if (!isActive()) return;
      setStored(cached);
      if (!token || isOffline) return;
      const server = await itemsService
        .getWishes(listId, token)
        .catch(() => null);
      if (!server || !isActive()) return;
      const merged = reconcileWishes(listId, server, await pendingOps(userId));
      await localLibrary.writeWishes(userId, listId, merged);
      if (isActive()) setStored(merged);
    },
    [userId, token, listId, isOffline]
  );

  useEffect(() => {
    let active = true;
    void load(() => active);
    return () => {
      active = false;
    };
  }, [load]);

  useEffect(() => {
    if (lastSyncedAt === 0) return;
    let active = true;
    void load(() => active);
    return () => {
      active = false;
    };
  }, [lastSyncedAt, load]);

  const wishes = useMemo(
    () =>
      stored.filter(
        (wish) =>
          wish.list_id === listId && !duplicateItemName(items, wish.name)
      ),
    [stored, listId, items]
  );

  const saveWish = useCallback(
    async (draft: ItemFormDraft): Promise<string | null> => {
      if (!userId) return AUTH_ERROR;
      const key = normalizeItemName(draft.name);
      if (stored.some((entry) => normalizeItemName(entry.name) === key))
        return DUPLICATE_WISH_ERROR;
      const wish: Wish = {
        wish_id: newId(),
        list_id: listId,
        name: draft.name.trim(),
        description: draft.description.trim() || null,
        icon: draft.icon,
        created_at: new Date().toISOString(),
      };
      const outcome = await mutate(
        {
          id: newId(),
          createdAt: wish.created_at,
          kind: 'wish.create',
          listId,
          wish,
        },
        {
          applyLocal: () => localLibrary.applyLocalWishCreate(userId, wish),
          rollbackLocal: () =>
            localLibrary.applyLocalWishDelete(userId, listId, wish.wish_id),
        }
      );
      setStored(await localLibrary.readWishes(userId, listId));
      if (outcome.status === 'rejected') return outcome.message;
      notify(`Saved "${wish.name}" to your wishlist.`, '🔖');
      return null;
    },
    [listId, mutate, notify, stored, userId]
  );

  const removeWish = useCallback(
    async (wish: Wish) => {
      if (!userId) return;
      await mutate(
        {
          id: newId(),
          createdAt: new Date().toISOString(),
          kind: 'wish.delete',
          listId,
          wishId: wish.wish_id,
        },
        {
          applyLocal: () =>
            localLibrary.applyLocalWishDelete(userId, listId, wish.wish_id),
        }
      );
      setStored(await localLibrary.readWishes(userId, listId));
    },
    [listId, mutate, userId]
  );

  return { wishes, saveWish, removeWish };
}
