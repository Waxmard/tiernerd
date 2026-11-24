import assert from 'node:assert/strict';
import test from 'node:test';
import { checkFeatureMap } from './check-feature-map.mjs';

const source = `<Button accessibilityLabel="Create" />\n<Text>\n  My lists\n</Text>\nconst label = \`\${title}, \${count} items\`;`;

test('a map that matches the source passes', () => {
  const readme = '- [home](home.md): lists';
  const features = { 'home.md': 'axe tap --label "Create"\naxe tap --label "My lists"' };
  assert.deepEqual(checkFeatureMap({ readme, features, source }), []);
});

test('unlisted files, dangling links and missing labels are reported', () => {
  const readme = '- [home](home.md): lists\n- [gone](gone.md): removed';
  const features = {
    'home.md': 'axe tap --label "Create list"\naxe tap --label "items"',
    'extra.md': 'axe tap --label "Create"',
  };
  assert.deepEqual(checkFeatureMap({ readme, features, source }), [
    'features/README.md does not list extra.md: add it to the index',
    'features/README.md links gone.md, which does not exist: remove the entry or restore the file',
    'home.md: label "Create list" is not in frontend/src: update the feature file to the current label, or drive that control by agent ref',
    'home.md: label "items" is not in frontend/src: update the feature file to the current label, or drive that control by agent ref',
  ]);
});
