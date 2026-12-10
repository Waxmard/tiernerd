import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildListExport } from './listExport.ts';

const items = [
  { name: 'Up', rating: 9.5, description: 'Made me\ncry' },
  { name: 'Coco', rating: 8, description: null },
];

test('a scored list lists items best first with scores, then the wishlist', () => {
  assert.equal(
    buildListExport({
      title: 'Pixar movies',
      description: 'Family nights',
      rankingMode: 'score',
      items,
      wishes: [{ name: 'Soul', description: 'Jazz' }],
    }),
    'List: Pixar movies\nDescription: Family nights\n\nRanked, best first:\n1. Up (9.5/10): Made me cry\n2. Coco (8/10)\n\nWishlist, not ranked yet:\n- Soul: Jazz'
  );
});

test('a ranked list leaves out scores', () => {
  const text = buildListExport({
    title: 'Pixar movies',
    description: null,
    rankingMode: 'rank',
    items,
    wishes: [],
  });
  assert.equal(
    text,
    'List: Pixar movies\n\nRanked, best first:\n1. Up: Made me cry\n2. Coco'
  );
});

test('empty parts are left out', () => {
  const list = {
    title: 'Verify',
    description: null,
    rankingMode: 'score' as const,
    items: [],
  };
  assert.equal(
    buildListExport({ ...list, wishes: [{ name: 'Dune', description: null }] }),
    'List: Verify\n\nWishlist, not ranked yet:\n- Dune'
  );
  assert.equal(buildListExport({ ...list, wishes: [] }), 'List: Verify');
});
