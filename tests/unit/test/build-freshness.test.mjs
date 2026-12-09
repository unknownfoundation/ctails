// Acceptance must refuse a broken standalone distribution before it starts any test child.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, symlinkSync, unlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { copySourceFiles, makeTree, removeTrees } from '../checks/tree.mjs';

const site = new URL('../../../', import.meta.url);
const app = 'src/cloudsunset';
const page = 'cloudsunset/index.html';
const font = 'family/fonts/atkinson-hyperlegible/atkinson-hyperlegible-normal-3.woff2';
const fixtureTest = "import { it } from 'node:test'; it('freshness child ran', () => {});";

function acceptanceFixture() {
  const root = makeTree({
    [app + '/pages.json']: { pages: { [page]: {} } },
    [app + '/build.json']: {
      styles: { out: 'cloudsunset/cloudsunset.css' },
      parts: { out: 'cloudsunset/parts', files: [{ name: 'retirements', source: app + '/retirements.json' }] },
    },
    [app + '/retirements.json']: [],
    ['src/apps/cloudsunset/dist/' + page]: '<link rel="stylesheet" href="cloudsunset.css"><title>Cloud Sunset</title>',
    ['src/apps/cloudsunset/dist/cloudsunset/cloudsunset.css']: '@import "../family/fonts/fonts.css";',
    ['src/apps/cloudsunset/dist/family/fonts/fonts.css']: '@font-face { src: url("./atkinson-hyperlegible/atkinson-hyperlegible-normal-3.woff2"); }',
    ['src/apps/cloudsunset/dist/' + font]: 'held font bytes',
    ['src/apps/cloudsunset/dist/cloudsunset/parts/retirements.js']: 'window.FamilyParts.register("retirements",[]);',
    ['src/apps/cloudsunset/dist/cloudsunset/parts/parts.js']: '',
    ['src/apps/cloudsunset/dist/cloudsunset/parts/parts.json']: { parts: [{ file: 'retirements.js' }] },
    'tests/unit/cloudsunset/probe.test.mjs': fixtureTest,
    'tests/unit/family/probe.test.mjs': fixtureTest,
    'scripts/check/all.mjs': "console.log('all: 1 checks run, 0 failed');",
  });
  for (const path of [
    'scripts/build/review-addresses.mjs', 'scripts/test/accept.mjs', 'scripts/test/build-freshness.mjs', 'scripts/test/page-resources.mjs', 'scripts/test/report-run.mjs',
    'scripts/test/suites.mjs', 'scripts/test/browser-inventory.json',
    'scripts/build/parts.mjs', 'scripts/build/node-version.mjs', 'scripts/check/html.mjs', 'scripts/lib/first-load.mjs',
  ]) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    cpSync(new URL(path, site), join(root, path));
  }
  // These imports plan browser visits. The probe must finish before it needs any visit.
  mkdirSync(join(root, 'tests'), { recursive: true });
  for (const path of ['tests/addresses', 'tests/lib']) {
    symlinkSync(fileURLToPath(new URL(path, site)), join(root, path), 'dir');
  }
  const earlier = new Date('2000-01-01T00:00:00Z');
  const later = new Date('2000-01-02T00:00:00Z');
  copySourceFiles(root, { timestamp: earlier });
  for (const path of [app + '/pages.json', app + '/build.json', app + '/retirements.json',
    'scripts/build/parts.mjs', 'scripts/build/node-version.mjs',
    'scripts/build/review-addresses.mjs', 'scripts/check/html.mjs', 'scripts/lib/first-load.mjs']) {
    utimesSync(join(root, path), earlier, earlier);
  }
  for (const path of [page, font, 'cloudsunset/cloudsunset.css', 'family/fonts/fonts.css',
    'cloudsunset/parts/retirements.js', 'cloudsunset/parts/parts.js', 'cloudsunset/parts/parts.json']) {
    utimesSync(join(root, 'src/apps/cloudsunset', 'dist', path), later, later);
  }
  return root;
}

function accept(root) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  return spawnSync(process.execPath, ['scripts/test/accept.mjs', 'cloudsunset', '--skip-browser'],
    { cwd: root, encoding: 'utf8', env });
}

describe('acceptance build freshness', () => {
  after(removeTrees);

  it('refuses built pages older than a changed footer version', () => {
    const root = acceptanceFixture();
    const manifest = join(root, 'package.json');
    writeFileSync(manifest, '{"version":"1.0.0"}');
    utimesSync(manifest, new Date('2000-01-01'), new Date('2000-01-01'));
    const current = accept(root);
    assert.equal(current.status, 0, current.stdout + current.stderr);
    writeFileSync(manifest, '{"version":"1.0.1"}');
    const stale = accept(root);
    assert.equal(stale.status, 3, stale.stdout + stale.stderr);
    assert.match(stale.stderr, /stale build/);
  });

  it('keeps Sunset fresh when only an unrelated Forest simulation tool changes', () => {
    const root = acceptanceFixture();
    const current = accept(root);
    assert.equal(current.status, 0, current.stdout + current.stderr);
    writeFileSync(join(root, 'scripts/lib/forest-run-player.mjs'), 'export const simulation = 2;');
    const unrelated = accept(root);
    assert.equal(unrelated.status, 0, unrelated.stdout + unrelated.stderr);
  });

  it('N016 refuses a missing declared part in an otherwise current build', () => {
    const root = acceptanceFixture();
    unlinkSync(join(root, 'src/apps/cloudsunset/dist/cloudsunset/parts/retirements.js'));
    const result = accept(root);
    assert.equal(result.status, 3, result.stdout + result.stderr);
    assert.match(result.stderr, /^cloudsunset: missing build\./);
    assert.equal(result.stdout, '');
  });

  it('R07 names the missing consumed font before any child and accepts the intact build', () => {
    const root = acceptanceFixture();
    const intact = accept(root);
    assert.equal(intact.status, 0, intact.stdout + intact.stderr);
    assert.match(intact.stdout, /cloudsunset: unit 1\/1, family 1\/1, checks 1 run 0 failed, addresses skipped, look skipped: ACCEPTED WITHOUT BROWSER$/m);

    unlinkSync(join(root, 'src/apps/cloudsunset', 'dist', font));
    const result = accept(root);
    assert.equal(result.status, 3, result.stdout + result.stderr);
    assert.ok(result.stderr.includes('missing build resource ' + font), result.stderr);
    assert.equal(result.stdout, '');
  });
});
