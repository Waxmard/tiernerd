import { readdirSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const SCAN_DIRS = ['frontend/src'];
const SCAN_FILES = ['frontend/App.tsx', 'frontend/app.config.ts', 'frontend/index.ts'];
const SOURCE_TEXT = /\.(ts|tsx)$/;
const CHECKED = /^frontend\/src\/.*\.tsx?$/;
const TESTS = /\.test\./;

const declaration =
  /^export\s+(?:async\s+)?(?:function\*?|const|let|class|type|interface|enum)\s+([A-Za-z_$][\w$]*)/gm;

// ponytail: counts name mentions as text, so a same-named property or local hides an unused export, and `export { a }` lists are not read. Switch to knip if that bites.
export function findUnusedExports({ texts, checked, tests }) {
  const errors = [];
  for (const [file, text] of texts) {
    if (!checked.test(file)) continue;
    for (const [, name] of text.matchAll(declaration)) {
      const mention = new RegExp(`(?<![\\w$])${name.replaceAll('$', '\\$')}(?![\\w$])`, 'g');
      const count = (value) => value.match(mention)?.length ?? 0;
      let source = 0;
      let tested = 0;
      for (const [other, otherText] of texts) {
        if (other === file) continue;
        if (tests.test(other)) tested += count(otherText);
        else source += count(otherText);
      }
      if (source) continue;
      if (!tested) {
        errors.push(
          `${file}: ${name} is not used outside this file. Remove "export", or delete it if this file does not use it either.`,
        );
      } else if (count(text) === 1) {
        errors.push(
          `${file}: only tests use ${name}. Delete it with its tests, switch the tests to the function the app calls, or move it to tests/fixtures/.`,
        );
      }
    }
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href) {
  const files = [
    ...SCAN_DIRS.flatMap((dir) =>
      readdirSync(dir, { recursive: true })
        .filter((file) => SOURCE_TEXT.test(file))
        .map((file) => join(dir, file)),
    ),
    ...SCAN_FILES,
  ];
  const texts = new Map(files.map((file) => [file, readFileSync(file, 'utf8')]));
  const errors = findUnusedExports({ texts, checked: CHECKED, tests: TESTS });
  for (const error of errors) console.error(error);
  if (errors.length) process.exitCode = 1;
  else console.log('unused-exports OK');
}
