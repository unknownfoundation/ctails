// Refuse each retired source directory while accepting the current layout.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const RUNNER = fileURLToPath(new URL('../../../scripts/check/all.mjs', import.meta.url));
const PRODUCTS = ['cloudballoon', 'cloudforest', 'cloudsoup', 'cloudsunset', 'system'];
const RETIRED = ['apps', 'family', ...PRODUCTS.map(product => `src/apps/${product}/src`)];

function emptyTree(t) {
  const root = mkdtempSync(join(tmpdir(), 'source-roots-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return root;
}

function movedTree(t, products = PRODUCTS) {
  const root = emptyTree(t);
  for (const directory of [...products.map(product => `src/apps/${product}`), 'src/family', 'tests/apps', 'tests/family']) {
    mkdirSync(join(root, directory), { recursive: true });
  }
  return root;
}

function check(root) {
  return spawnSync(process.execPath, [RUNNER, '--check=source-roots', '--root=' + root], { encoding: 'utf8' });
}

describe('source roots', () => {
  it('MM.01 refuses a root that does not exist', t => {
    const result = check(join(emptyTree(t), 'missing'));
    assert.equal(result.status, 1, result.stderr || result.stdout);
    assert.match(result.stdout, /source-roots: src\/apps\/system\/: missing product directory/);
  });

  it('MM.01 refuses an empty root', t => {
    const result = check(emptyTree(t));
    assert.equal(result.status, 1, result.stderr || result.stdout);
    assert.match(result.stdout, /source-roots: src\/apps\/system\/: missing product directory/);
  });

  it('MM.01 refuses a root missing a product even when another directory takes its place', t => {
    const result = check(movedTree(t, ['cloudballoon', 'cloudforest', 'cloudsoup', 'cloudsunset', 'unlisted']));
    assert.equal(result.status, 1, result.stderr || result.stdout);
    assert.match(result.stdout, /source-roots: src\/apps\/system\/: missing product directory/);
  });

  it('MM.01 accepts the moved tree and same-named folders elsewhere', t => {
    const result = check(movedTree(t));
    assert.equal(result.status, 0, result.stderr || result.stdout);
    assert.match(result.stdout, /source-roots: .*7 paths read, 0 findings/);
    assert.match(result.stdout, /all: 1 checks run, 0 failed/);
  });

  for (const directory of RETIRED) {
    it(`MM.01 refuses the retired directory ${directory}`, t => {
      const root = movedTree(t);
      mkdirSync(join(root, directory), { recursive: true });
      const result = check(root);
      assert.equal(result.status, 1, result.stderr || result.stdout);
      assert.ok(result.stdout.includes(`source-roots: ${directory}/:`), result.stdout);
      assert.match(result.stdout, /source-roots: .*7 paths read, 1 finding/);
    });
  }
});
