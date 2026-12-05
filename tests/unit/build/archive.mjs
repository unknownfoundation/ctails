// Copy the standalone build inputs into a temporary site.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { ROOT } from '../../lib/roots.mjs';

export const PRODUCTS = ['cloudballoon', 'cloudforest', 'cloudsoup', 'cloudsunset'];
// A Forest build of the whole deck takes about 13 seconds on a quiet machine and over 20 under a parallel test run; the limit
// only stops a build that hangs.
const SITE_RUN_LIMIT_MS = 120_000;
export const readJson = (root, path) => JSON.parse(readFileSync(join(root, path), 'utf8'));
export const writeJson = (root, path, value) => writeFileSync(join(root, path), JSON.stringify(value) + '\n');

export function archive(t) {
  const base = mkdtempSync(join(tmpdir(), 'site-archive-'));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  const root = join(base, 'site');
  for (const name of ['src/apps', 'src/family', 'scripts', 'package.json', 'LICENSE', 'LICENSE-CONTENT']) {
    cpSync(join(ROOT, name), join(root, name), { recursive: true, verbatimSymlinks: true, filter: path => basename(path) !== 'dist' });
  }
  return root;
}

export function runSite(root, path, ...args) {
  return spawnSync(process.execPath, [join(root, path), ...args], { cwd: root, encoding: 'utf8', timeout: SITE_RUN_LIMIT_MS });
}

export function buildArchive(root, site) {
  const result = runSite(root, 'scripts/build/build.mjs', site);
  assert.equal(result.status, 0, result.stdout + result.stderr);
  return join(root, 'src/apps', site, 'dist', site);
}
