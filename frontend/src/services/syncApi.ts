import { newId } from '../utils/id.ts';
import { ApiError } from './apiError.ts';
import { authService } from './authService.ts';
import { normalizeItemName } from './itemNames.ts';
import { itemsService } from './itemsService.ts';
import { listsService } from './listsService.ts';
import type { SyncOp } from './syncQueue.ts';

export async function applyOpToApi(op: SyncOp, token: string): Promise<void> {
  switch (op.kind) {
    case 'list.create':
      await listsService.createList(op.list, token);
      return;
    case 'list.update':
      await listsService.updateListMetadata(op.listId, op.metadata, token);
      return;
    case 'list.delete':
      await listsService.deleteList(op.listId, token);
      return;
    case 'item.create': {
      const payload = {
        item_id: op.itemId,
        name: op.name,
        description: op.description ?? undefined,
        icon: op.icon ?? undefined,
        gap: op.gap,
      };
      try {
        await itemsService.createItem(op.listId, payload, token);
      } catch (error) {
        if (!(error instanceof ApiError) || error.status !== 409) throw error;
        const items = await listsService.getListItems(op.listId, token);
        const present = items.some(
          (item) =>
            item.item_id === op.itemId ||
            normalizeItemName(item.name) === normalizeItemName(op.name)
        );
        if (present) return;
        await itemsService.createItem(
          op.listId,
          { ...payload, item_id: newId() },
          token
        );
      }
      return;
    }
    case 'item.update':
      await itemsService.updateItem(
        op.itemId,
        {
          name: op.name,
          description: op.description,
          icon: op.icon,
          manual_rating: op.manualRating,
        },
        token
      );
      return;
    case 'item.delete':
      await itemsService.deleteItem(op.itemId, token);
      return;
    case 'wish.create':
      await itemsService.createWish(op.listId, op.wish, token);
      return;
    case 'wish.update':
      await itemsService.updateWishIcon(op.listId, op.wishId, op.icon, token);
      return;
    case 'wish.delete':
      await itemsService.deleteWish(op.listId, op.wishId, token);
      return;
    case 'ranking.set':
      await listsService.setRanking(op.listId, op.itemId, op.gap, token);
      return;
    case 'lists.reorder':
      await listsService.setListOrder(op.listIds, token);
      return;
    case 'user.listSort':
      await authService.setListSort(op.listSort, token);
  }
}
