import assert from 'node:assert/strict';
import test from 'node:test';
import { findUnusedExports } from './check-unused-exports.mjs';

const check = (files) =>
  findUnusedExports({ texts: new Map(Object.entries(files)), checked: /^src\/lib\//, tests: /^tests\// });

test('an export that source uses, or that its own file and its tests use, passes', () => {
  assert.deepEqual(
    check({
      'src/lib/a.ts': 'export const used = 1;\nexport function internal() {}\nconst again = internal();\n',
      'src/routes/page.ts': "import { used } from '../lib/a.ts';\nexport const load = used;\n",
      'tests/a.test.ts': "import { internal } from '../src/lib/a.ts';\n",
    }),
    [],
  );
});

test('every kind of unused export is reported', () => {
  assert.deepEqual(
    check({
      'src/lib/a.ts': 'export type Local = number;\nexport const local: Local = 1;\nexport function onlyTested() {}\n',
      'tests/a.test.ts': "import { onlyTested } from '../src/lib/a.ts';\n",
    }),
    [
      'src/lib/a.ts: Local is not used outside this file. Remove "export", or delete it if this file does not use it either.',
      'src/lib/a.ts: local is not used outside this file. Remove "export", or delete it if this file does not use it either.',
      'src/lib/a.ts: only tests use onlyTested. Delete it with its tests, switch the tests to the function the app calls, or move it to tests/fixtures/.',
    ],
  );
});
