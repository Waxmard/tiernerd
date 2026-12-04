import { api } from './api';

export interface Item {
  item_id: string;
  list_id: string;
  name: string;
  description: string | null;
  icon: string | null;
  rating: number;
  manual_rating: number | null;
  position: string;
  created_at: string;
  updated_at: string;
}

export interface Wish {
  wish_id: string;
  list_id: string;
  name: string;
  description: string | null;
  icon: string | null;
  created_at: string;
}

export interface CreateItemRequest {
  name: string;
  description?: string;
  icon?: string;
  gap: number;
}

export interface UpdateItemRequest {
  name?: string;
  description?: string | null;
  manual_rating?: number | null;
  icon?: string | null;
}

export const itemsService = {
  createItem: (
    listId: string,
    itemData: CreateItemRequest & { item_id: string },
    token: string
  ): Promise<Item> =>
    api.post<Item>(
      `/api/items/?list_id=${encodeURIComponent(listId)}`,
      itemData,
      token
    ),

  updateItem: (
    itemId: string,
    itemData: UpdateItemRequest,
    token: string
  ): Promise<Item> =>
    api.put<Item>(`/api/items/items/${itemId}`, itemData, token),

  deleteItem: (itemId: string, token: string): Promise<void> =>
    api.delete<void>(`/api/items/items/${itemId}`, token),

  getWishes: (listId: string, token: string): Promise<Wish[]> =>
    api.get<Wish[]>(`/api/lists/${listId}/wishes`, token),

  createWish: (listId: string, wish: Wish, token: string): Promise<Wish> =>
    api.post<Wish>(
      `/api/lists/${listId}/wishes`,
      {
        wish_id: wish.wish_id,
        name: wish.name,
        description: wish.description ?? undefined,
        icon: wish.icon ?? undefined,
      },
      token
    ),

  deleteWish: (listId: string, wishId: string, token: string): Promise<void> =>
    api.delete<void>(`/api/lists/${listId}/wishes/${wishId}`, token),

  updateWishIcon: (
    listId: string,
    wishId: string,
    icon: string | null,
    token: string
  ): Promise<Wish> =>
    api.put<Wish>(`/api/lists/${listId}/wishes/${wishId}`, { icon }, token),
};
