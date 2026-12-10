import { api } from './api';

export interface EmojiSuggestionTarget {
  name: string;
  kind: 'list' | 'item';
  description?: string | null;
  listTitle?: string | null;
}

export interface ListQuestionTurn {
  question: string;
  answer: string;
}

export const aiService = {
  suggestEmojis: (
    target: EmojiSuggestionTarget,
    token: string
  ): Promise<string[]> =>
    api
      .post<{ emojis: string[] }>(
        '/api/ai/emoji',
        {
          name: target.name.trim(),
          kind: target.kind,
          description: [...(target.description ?? '').trim()]
            .slice(0, 500)
            .join(''),
          list_title: (target.listTitle ?? '').trim(),
        },
        token
      )
      .then((response) => response.emojis),

  fillItemEmojis: (
    listId: string,
    token: string
  ): Promise<{ updated: number; remaining: number }> =>
    api.post<{ updated: number; remaining: number }>(
      `/api/ai/lists/${listId}/item-emojis`,
      undefined,
      token
    ),

  suggestNextItem: (
    listId: string,
    exclude: string[],
    token: string
  ): Promise<string> =>
    api
      .post<{ name: string }>(
        `/api/ai/lists/${listId}/next-item`,
        { exclude },
        token
      )
      .then((response) => response.name),

  suggestNextList: (exclude: string[], token: string): Promise<string> =>
    api
      .post<{ title: string }>('/api/ai/next-list', { exclude }, token)
      .then((response) => response.title),

  askList: (
    listId: string,
    question: string,
    history: ListQuestionTurn[],
    token: string
  ): Promise<string> =>
    api
      .post<{ answer: string }>(
        `/api/ai/lists/${listId}/answer`,
        { question, history },
        token
      )
      .then((response) => response.answer),
};
