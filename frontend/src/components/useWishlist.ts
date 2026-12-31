import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNotify } from '../providers/NotificationProvider';
import { useNotifyWhenOnline, useSync } from '../providers/SyncProvider';
import { duplicateItemName, normalizeItemName } from '../services/itemNames';
import { type Item, itemsService, type Wish } from '../services/itemsService';
import type { ListView } from '../services/listsCache';
import { localLibrary, reconcileWishes } from '../services/localLibrary';
import { pendingOps } from '../services/syncQueue';
import { newId } from '../utils/id';
import type { ItemFormDraft } from './itemWorkspaceTypes';

const AUTH_ERROR = 'Authentication required';
const DUPLICATE_WISH_ERROR = 'This is already on your wishlist.';

type WishlistStatus = 'loading' | 'failed' | 'loaded';

const readLocalWishes = async (userId: string, listId: string) => {
  const cached = await localLibrary.readWishes(userId, listId);
  return {
    cached: cached !== null,
    wishes: cached ?? reconcileWishes(listId, [], await pendingOps(userId)),
  };
};

export interface Wishlist {
  wishes: Wish[];
  status: WishlistStatus;
  view: ListView;
  setView: (view: ListView) => void;
  selected: Wish | null;
  select: (wish: Wish | null) => void;
  saveWish: (draft: ItemFormDraft) => Promise<string | null>;
  removeWish: (wish: Wish) => Promise<void>;
  setWishIcon: (wish: Wish, icon: string | null) => Promise<void>;
  reload: () => Promise<void>;
}

export function useWishlist({
  userId,
  token,
  listId,
  items,
  suggestIcon,
}: {
  userId: string | null;
  token: string | null;
  listId: string;
  items: Item[];
  suggestIcon: (
    target: Pick<Item, 'name' | 'description'>
  ) => Promise<string | null>;
}): Wishlist {
  const { mutate, isOffline, lastSyncedAt } = useSync();
  const notify = useNotify();
  const notifyWhenOnline = useNotifyWhenOnline();
  const [stored, setStored] = useState<Wish[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const scope = `${userId}:${listId}`;
  const [loadState, setLoadState] = useState<{
    scope: string;
    status: WishlistStatus;
  }>({ scope: '', status: 'loading' });
  const [viewState, setViewState] = useState<{
    scope: string;
    view: ListView;
  }>({ scope: '', view: 'ranked' });
  const view = viewState.scope === scope ? viewState.view : 'ranked';
  const live = useRef({ userId, listId });
  live.current = { userId, listId };

  const syncStored = useCallback(async (owner: string, forList: string) => {
    const { wishes } = await readLocalWishes(owner, forList);
    if (live.current.userId === owner && live.current.listId === forList)
      setStored(wishes);
  }, []);

  const load = useCallback(
    async (isActive: () => boolean) => {
      if (!userId) return;
      const local = await readLocalWishes(userId, listId);
      if (!isActive()) return;
      setStored(local.wishes);
      if (local.cached) setLoadState({ scope, status: 'loaded' });
      const server =
        !token || isOffline
          ? null
          : await itemsService.getWishes(listId, token).catch(() => null);
      if (!isActive()) return;
      if (!server) {
        if (!local.cached) setLoadState({ scope, status: 'failed' });
        notifyWhenOnline("Couldn't load your wishlist.");
        return;
      }
      const merged = reconcileWishes(listId, server, await pendingOps(userId));
      if (isActive()) {
        setStored(merged);
        setLoadState({ scope, status: 'loaded' });
      }
      await localLibrary.writeWishes(userId, listId, merged);
    },
    [userId, token, listId, scope, isOffline, notifyWhenOnline]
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

  useEffect(() => {
    if (!userId) return;
    let active = true;
    void localLibrary.readListView(userId, listId).then((saved) => {
      if (!active) return;
      setViewState((prev) =>
        prev.scope === scope ? prev : { scope, view: saved }
      );
    });
    return () => {
      active = false;
    };
  }, [userId, listId, scope]);

  const setView = useCallback(
    (next: ListView) => {
      setViewState({ scope, view: next });
      if (userId) void localLibrary.writeListView(userId, listId, next);
    },
    [scope, userId, listId]
  );

  const wishes = useMemo(
    () =>
      stored.filter(
        (wish) =>
          wish.list_id === listId && !duplicateItemName(items, wish.name)
      ),
    [stored, listId, items]
  );

  const selected = wishes.find((wish) => wish.wish_id === selectedId) ?? null;
  const select = useCallback(
    (wish: Wish | null) => setSelectedId(wish?.wish_id ?? null),
    []
  );

  const setWishIcon = useCallback(
    async (wish: Wish, icon: string | null) => {
      if (!userId || icon === wish.icon) return;
      await mutate(
        {
          id: newId(),
          createdAt: new Date().toISOString(),
          kind: 'wish.update',
          listId,
          wishId: wish.wish_id,
          icon,
        },
        {
          applyLocal: () =>
            localLibrary.applyLocalWishIcon(userId, listId, wish.wish_id, icon),
        }
      );
      await syncStored(userId, listId);
    },
    [listId, mutate, syncStored, userId]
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
      await syncStored(userId, listId);
      if (outcome.status === 'rejected') return outcome.message;
      notify(`Saved "${wish.name}" to your wishlist.`, '🔖');
      if (!wish.icon)
        void suggestIcon(wish)
          .then(async (icon) => {
            if (!icon) return;
            const saved = await readLocalWishes(userId, listId);
            const entry = saved.wishes.find(
              (candidate) => candidate.wish_id === wish.wish_id
            );
            if (entry && !entry.icon) await setWishIcon(entry, icon);
          })
          .catch(() => undefined);
      return null;
    },
    [
      listId,
      mutate,
      notify,
      setWishIcon,
      stored,
      suggestIcon,
      syncStored,
      userId,
    ]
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
      await syncStored(userId, listId);
    },
    [listId, mutate, syncStored, userId]
  );

  const reload = useCallback(() => load(() => true), [load]);

  return {
    wishes,
    status: loadState.scope === scope ? loadState.status : 'loading',
    view,
    setView,
    selected,
    select,
    saveWish,
    removeWish,
    setWishIcon,
    reload,
  };
}
