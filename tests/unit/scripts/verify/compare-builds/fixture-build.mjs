// Produce controlled build distributions and their descriptor for the build comparison tests.
import { existsSync, mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const delivery = JSON.parse(readFileSync('delivery.json', 'utf8'));
const mode = process.env.SITE_REVIEW_ADDRESSES === '1' ? 'review' : 'ordinary';
const contents = readFileSync(delivery.optionalSource && existsSync(delivery.optionalSource) ? delivery.optionalSource : delivery.source);

if (delivery.fails) process.exit(7);
if (delivery.forbidsReviewVariable && Object.hasOwn(process.env, 'SITE_REVIEW_ADDRESSES')) process.exit(8);
for (const { id, root } of delivery.distributions) {
  if (delivery.omits === id) continue;
  if (delivery.retains === id && existsSync(root)) continue;
  if (existsSync(root)) throw new Error('Output folder was not empty: ' + root);
  mkdirSync(root, { recursive: true });
  for (const [path, value] of Object.entries(delivery.files[id])) {
    const output = join(root, path);
    mkdirSync(dirname(output), { recursive: true });
    writeFileSync(output, value === null ? contents : value);
  }
  if (delivery.link === id) symlinkSync('index.txt', join(root, 'linked.txt'));
}
if (delivery.rootLink) symlinkSync('dist', 'linked-output', 'dir');
if (delivery.descriptor !== false) {
  const descriptor = {
    schemaVersion: 1,
    mode,
    distributions: delivery.distributions,
    buildCommand: 'npm run build',
    ...delivery.descriptor,
  };
  writeFileSync('build-descriptor.json', JSON.stringify(descriptor));
}
