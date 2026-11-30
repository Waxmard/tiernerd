import assert from 'node:assert/strict';
import test from 'node:test';
import { checkFeatureMap } from './check-feature-map.mjs';

const source = `<Button accessibilityLabel="Create" />\n<Text>\n  My lists\n</Text>\nconst label = \`\${title}, \${count} items\`;`;

test('a map that matches the source passes', () => {
  const readme = '- [home](home.md): lists\n- `screens/HomeScreen.tsx` → [home](home.md)';
  const features = { 'home.md': '`aria/Create`\n`aria/My lists`' };
  assert.deepEqual(checkFeatureMap({ readme, features, source, sources: ['screens/HomeScreen.tsx'] }), []);
});

test('unlisted files, dangling links, unmapped sources, stale rows and missing labels are reported', () => {
  const readme = '- [home](home.md): lists\n- [gone](gone.md): removed\n- `screens/Old.tsx` → [home](home.md)';
  const features = {
    'home.md': '`aria/Create list`\n`aria/items`',
    'extra.md': '`aria/Create`',
  };
  assert.deepEqual(checkFeatureMap({ readme, features, source, sources: ['screens/HomeScreen.tsx'] }), [
    'features/README.md does not list extra.md: add it to the index',
    'features/README.md links gone.md, which does not exist: remove the entry or restore the file',
    'features/README.md does not map screens/HomeScreen.tsx: add it to the Source map with the feature file to drive',
    'features/README.md maps screens/Old.tsx, which does not exist: remove it or fix the path',
    'home.md: label "Create list" is not in frontend/src: update the feature file to the current label, or drive that control from tab.observe()',
    'home.md: label "items" is not in frontend/src: update the feature file to the current label, or drive that control from tab.observe()',
  ]);
});
