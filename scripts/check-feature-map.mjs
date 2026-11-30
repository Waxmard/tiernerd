import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function checkFeatureMap({ readme, features, source, sources }) {
  const errors = [];
  const linked = new Set([...readme.matchAll(/\(([^)\s]+\.md)\)/g)].map((match) => match[1]));
  for (const file of Object.keys(features)) {
    if (!linked.has(file)) errors.push(`features/README.md does not list ${file}: add it to the index`);
  }
  for (const file of linked) {
    if (!(file in features)) {
      errors.push(`features/README.md links ${file}, which does not exist: remove the entry or restore the file`);
    }
  }
  for (const file of sources) {
    if (!readme.includes(`\`${file}\``)) {
      errors.push(`features/README.md does not map ${file}: add it to the Source map with the feature file to drive`);
    }
  }
  for (const [, file] of readme.matchAll(/`([\w-]+(?:\/[\w.-]+)+\.tsx?)`/g)) {
    if (!sources.includes(file)) {
      errors.push(`features/README.md maps ${file}, which does not exist: remove it or fix the path`);
    }
  }
  for (const [file, text] of Object.entries(features)) {
    for (const [, label] of text.matchAll(/`aria\/([^`]+)`/g)) {
      if (!new RegExp(`["'\`>]\\s*${escapeRegExp(label)}\\s*["'\`<]`).test(source)) {
        errors.push(
          `${file}: label "${label}" is not in frontend/src: update the feature file to the current label, or drive that control from tab.observe()`,
        );
      }
    }
  }
  return errors;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const featuresDir = join(rootDir, '.agents/skills/verify-tiernerd/features');
  if (!existsSync(featuresDir)) {
    console.error('features directory missing: .agents/skills/verify-tiernerd/features');
    process.exitCode = 1;
  } else {
    const features = {};
    for (const file of readdirSync(featuresDir)) {
      if (file.endsWith('.md') && file !== 'README.md') features[file] = readFileSync(join(featuresDir, file), 'utf8');
    }
    const srcDir = join(rootDir, 'frontend/src');
    const files = readdirSync(srcDir, { recursive: true });
    const source = files
      .filter((file) => /\.tsx?$/.test(file))
      .map((file) => readFileSync(join(srcDir, file), 'utf8'))
      .join('\n');
    const sources = files.filter((file) => /\.tsx$|^components\/use[A-Z]\w*\.ts$/.test(file));
    const readmePath = join(featuresDir, 'README.md');
    const readme = existsSync(readmePath) ? readFileSync(readmePath, 'utf8') : '';
    const errors = checkFeatureMap({ readme, features, source, sources });
    for (const error of errors) console.error(error);
    if (errors.length) process.exitCode = 1;
  }
}
