import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('./check-comments.py', import.meta.url));

test('an apostrophe in JSX text does not hide a later comment', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'comments-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const file = join(dir, 'a.tsx');
  writeFileSync(file, "const a = <Text>don't</Text>;\n// hidden\n");

  const result = spawnSync('python3', [script, file], { encoding: 'utf8' });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /a\.tsx:2:/);
});
