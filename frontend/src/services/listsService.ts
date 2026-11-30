import type { ListIcon } from '../design-system/tokens/colors';
import { api } from './api';
import type { Item } from './itemsService';

export type ListRankingMode = 'rank' | 'score';

export interface ListSimple {
  list_id: string;
  title: string;
  description: string | null;
  icon: ListIcon | null;
  ranking_mode: ListRankingMode;
  created_at: string;
  updated_at: string;
  item_count: number;
  position: number | null;
}

export type ListMetadata = Omit<ListSimple, 'item_count'>;

export interface ListCreatePayload {
  list_id: string;
  title: string;
  description: string | null;
  icon: ListIcon | null;
  ranking_mode: ListRankingMode;
}

export type ListMetadataPatch = Partial<
  Pick<ListCreatePayload, 'title' | 'description' | 'icon' | 'ranking_mode'>
>;

export interface ListOptionsInput {
  title: string;
  description: string | null;
  ranking_mode: ListRankingMode;
  icon: ListIcon | null;
}

const metadataForm = (metadata: object): FormData => {
  const form = new FormData();
  form.append('metadata', JSON.stringify(metadata));
  return form;
};

export const listsService = {
  getLists: (token: string): Promise<ListSimple[]> =>
    api.get<ListSimple[]>('/api/lists/', token),
  getList: (listId: string, token: string): Promise<ListMetadata> =>
    api.get<ListMetadata>(`/api/lists/${listId}`, token),
  getListItems: (listId: string, token: string) =>
    api.get<Item[]>(`/api/lists/${listId}/items`, token),
  createList: (
    payload: ListCreatePayload,
    token: string
  ): Promise<ListMetadata> =>
    api.post<ListMetadata>('/api/lists/', metadataForm(payload), token),
  updateListMetadata: (
    listId: string,
    metadata: ListMetadataPatch,
    token: string
  ): Promise<ListMetadata> =>
    api.put<ListMetadata>(
      `/api/lists/${listId}`,
      metadataForm(metadata),
      token
    ),
  setRanking: (
    listId: string,
    itemId: string,
    gap: number,
    token: string
  ): Promise<Item[]> =>
    api.put<Item[]>(
      `/api/lists/${listId}/ranking`,
      { item_id: itemId, gap },
      token
    ),
  setListOrder: (listIds: string[], token: string): Promise<void> =>
    api.put<void>('/api/lists/order', { list_ids: listIds }, token),
  deleteList: (listId: string, token: string) =>
    api.delete<void>(`/api/lists/${listId}`, token),
};
