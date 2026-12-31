import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  applyListOrder,
  calendarDaysAgo,
  parseListSort,
  reconcileListSort,
  sortLists,
} from './listSort.ts';
import type { ListSimple } from './listsService.ts';
import type { SyncOp } from './syncQueue.ts';

const list = (overrides: Partial<ListSimple>): ListSimple => ({
  list_id: 'a',
  title: 'A',
  description: null,
  icon: null,
  ranking_mode: 'score',
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  item_count: 0,
  position: null,
  ...overrides,
});

const ids = (lists: ListSimple[]): string[] => lists.map((l) => l.list_id);

test('calendarDaysAgo counts local dates, not 24-hour blocks', () => {
  const morning = new Date(2026, 2, 9, 8);
  assert.equal(calendarDaysAgo(new Date(2026, 2, 9, 0, 1), morning), 0);
  assert.equal(calendarDaysAgo(new Date(2026, 2, 8, 23), morning), 1);
  assert.equal(calendarDaysAgo(new Date(2026, 2, 7, 9), morning), 2);
  assert.equal(calendarDaysAgo(new Date(2026, 2, 10, 1), morning), 0);
});

test('modified sorts newest update first', () => {
  const lists = [
    list({ list_id: 'old', updated_at: '2026-01-01T00:00:00.000Z' }),
    list({ list_id: 'new', updated_at: '2026-01-02T00:00:00.000Z' }),
  ];
  assert.deepEqual(ids(sortLists(lists, 'modified')), ['new', 'old']);
});

test('created sorts newest creation first and breaks ties on id', () => {
  const lists = [
    list({ list_id: 'b', created_at: '2026-01-01T00:00:00.000Z' }),
    list({ list_id: 'a', created_at: '2026-01-01T00:00:00.000Z' }),
    list({ list_id: 'c', created_at: '2026-01-02T00:00:00.000Z' }),
  ];
  assert.deepEqual(ids(sortLists(lists, 'created')), ['c', 'a', 'b']);
});

test('title sorts case-insensitively with numeric awareness', () => {
  const lists = ['list 10', 'List 2', 'apple'].map((title) =>
    list({ list_id: title, title })
  );
  assert.deepEqual(ids(sortLists(lists, 'title')), [
    'apple',
    'List 2',
    'list 10',
  ]);
});

test('manual puts unplaced lists first, newest first, then placed by position', () => {
  const lists = [
    list({ list_id: 'p1', position: 1 }),
    list({
      list_id: 'u-old',
      created_at: '2026-01-01T00:00:00.000Z',
    }),
    list({ list_id: 'p0', position: 0 }),
    list({
      list_id: 'u-new',
      created_at: '2026-01-02T00:00:00.000Z',
    }),
  ];
  assert.deepEqual(ids(sortLists(lists, 'manual')), [
    'u-new',
    'u-old',
    'p0',
    'p1',
  ]);
});

test('sortLists does not mutate its input', () => {
  const lists = [list({ list_id: 'b', title: 'B' }), list({ title: 'A' })];
  const sorted = sortLists(lists, 'title');
  assert.deepEqual(ids(lists), ['b', 'a']);
  assert.notEqual(sorted, lists);
});

test('parseListSort falls back to modified', () => {
  assert.equal(parseListSort('x'), 'modified');
  assert.equal(parseListSort(undefined), 'modified');
  assert.equal(parseListSort('manual'), 'manual');
});

test('applyListOrder places named lists and nulls the rest', () => {
  const lists = [
    list({ list_id: 'a', position: 0 }),
    list({ list_id: 'b', position: 1 }),
    list({ list_id: 'c' }),
  ];
  assert.deepEqual(
    applyListOrder(lists, ['c', 'a', 'c']).map((l) => [l.list_id, l.position]),
    [
      ['a', 1],
      ['b', null],
      ['c', 0],
    ]
  );
});

test('reconcileListSort returns the last queued choice, else the server value', () => {
  const op = (id: string, listSort: 'title' | 'manual'): SyncOp => ({
    id,
    createdAt: '2026-01-01T00:00:00.000Z',
    kind: 'user.listSort',
    listSort,
  });
  assert.equal(reconcileListSort('created', []), 'created');
  assert.equal(
    reconcileListSort('created', [op('1', 'title'), op('2', 'manual')]),
    'manual'
  );
});
