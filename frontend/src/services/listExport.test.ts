import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildListExport, listExportFileName } from './listExport.ts';

const RANK_INTRO =
  'This is a personal ranked list exported from TierNerd. The owner ranked the items by comparing them head to head. 1 is their favorite. Notes after "|" are the owner\'s own words.';
const SCORE_INTRO =
  'This is a personal ranked list exported from TierNerd. The owner ranked the items by comparing them head to head. 1 is their favorite. Scores are out of 10. Notes after "|" are the owner\'s own words.';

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
    `# Pixar movies\nFamily nights\n\n${SCORE_INTRO}\n\n## Ranked (2 items, best first)\n1. Up | 9.5/10 | Made me cry\n2. Coco | 8/10\n\n## Wishlist (1 item, wants to try, not ranked yet)\n- Soul | Jazz`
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
    `# Pixar movies\n\n${RANK_INTRO}\n\n## Ranked (2 items, best first)\n1. Up | Made me cry\n2. Coco`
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
    `# Verify\n\n${SCORE_INTRO}\n\n## Wishlist (1 item, wants to try, not ranked yet)\n- Dune`
  );
  assert.equal(
    buildListExport({ ...list, wishes: [] }),
    `# Verify\n\n${SCORE_INTRO}`
  );
});

test('file names drop unsafe characters, leading dots and excess length', () => {
  assert.equal(listExportFileName('Pixar movies'), 'Pixar movies.txt');
  assert.equal(
    listExportFileName('Sci-fi: best/worst?'),
    'Sci-fi best worst.txt'
  );
  assert.equal(listExportFileName('.hidden'), 'hidden.txt');
  assert.equal(listExportFileName('???'), 'TierNerd list.txt');
  assert.equal(listExportFileName('a'.repeat(70)), `${'a'.repeat(60)}.txt`);
});
