import { sortListsByRecency } from './listsCache.ts';
import type { ListSimple } from './listsService.ts';
import type { SyncOp } from './syncQueue.ts';

export type ListSort = 'modified' | 'manual' | 'title' | 'created';

export const LIST_SORT_CHOICES: {
  value: ListSort;
  title: string;
  description: string;
  emoji: string;
}[] = [
  {
    value: 'modified',
    title: 'Recently modified',
    description: 'The list you changed last comes first.',
    emoji: '🕒',
  },
  {
    value: 'created',
    title: 'Recently created',
    description: 'The newest list comes first.',
    emoji: '🆕',
  },
  {
    value: 'title',
    title: 'Title A to Z',
    description: 'Alphabetical by title.',
    emoji: '🔤',
  },
  {
    value: 'manual',
    title: 'Manual',
    description: 'Drag the handle on a list to move it.',
    emoji: '✋',
  },
];

export function parseListSort(raw: unknown): ListSort {
  return LIST_SORT_CHOICES.some((choice) => choice.value === raw)
    ? (raw as ListSort)
    : 'modified';
}

const calendarDay = (date: Date): number =>
  Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000;

export const calendarDaysAgo = (date: Date, now = new Date()): number =>
  Math.max(0, calendarDay(now) - calendarDay(date));

const byId = (a: ListSimple, b: ListSimple): number =>
  a.list_id < b.list_id ? -1 : a.list_id > b.list_id ? 1 : 0;

const newestCreatedFirst = (a: ListSimple, b: ListSimple): number =>
  Date.parse(b.created_at) - Date.parse(a.created_at) || byId(a, b);

export function sortLists(lists: ListSimple[], sort: ListSort): ListSimple[] {
  if (sort === 'modified') return sortListsByRecency(lists);
  return [...lists].sort((a, b) => {
    if (sort === 'created') return newestCreatedFirst(a, b);
    if (sort === 'title') {
      return (
        a.title.localeCompare(b.title, undefined, {
          sensitivity: 'base',
          numeric: true,
        }) || byId(a, b)
      );
    }
    if (a.position == null && b.position == null) {
      return newestCreatedFirst(a, b);
    }
    if (a.position == null) return -1;
    if (b.position == null) return 1;
    return a.position - b.position || byId(a, b);
  });
}

export function applyListOrder(
  lists: ListSimple[],
  listIds: string[]
): ListSimple[] {
  const places = new Map<string, number>();
  for (const id of listIds) if (!places.has(id)) places.set(id, places.size);
  return lists.map((list) => ({
    ...list,
    position: places.get(list.list_id) ?? null,
  }));
}

export function reconcileListSort(
  serverSort: ListSort,
  ops: SyncOp[]
): ListSort {
  let sort = serverSort;
  for (const op of ops) if (op.kind === 'user.listSort') sort = op.listSort;
  return sort;
}
