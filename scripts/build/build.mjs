// Builds one site whole: its pages (src/apps/<site>/build.mjs), its one stylesheet (css.mjs), its one script (js.mjs), then
// every file its pages load into its dist/ (dist.mjs). Stops at the first step that fails.
//
//   node scripts/build/build.mjs <site>
import { openSourceFiles } from '../repository/source-files.mjs';
import './node-version.mjs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ALL_PRODUCTS } from './places.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, '..', '..');

const [site, ...extra] = process.argv.slice(2);
if (!ALL_PRODUCTS.includes(site) || extra.length) {
  console.error('usage: node scripts/build/build.mjs <' + ALL_PRODUCTS.join('|') + '>');
  process.exit(2);
}
const hasScripts = 'scripts' in JSON.parse(openSourceFiles().read(join(ROOT, 'src/apps', site, 'build.json'), 'utf8'));
const steps = [[openSourceFiles().locate(join('src/apps', site, 'build.mjs'))], [join(HERE, 'css.mjs'), site], [join(HERE, 'js.mjs'), site], [join(HERE, 'dist.mjs'), site]];
for (const args of steps) {
  if (args[0] === join(HERE, 'js.mjs') && !hasScripts) continue;
  const r = spawnSync(process.execPath, args, { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
}
