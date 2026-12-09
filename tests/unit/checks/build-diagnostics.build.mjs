// Scratch builds supply the actual dates and paths their messages could expose.
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { relative, join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

import { makeTree, removeTrees } from './tree.mjs';
import { copySourceTree } from '../../lib/roots.mjs';
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';

const SITE = fileURLToPath(new URL('../../../', import.meta.url));

function copyBuildSources(source, target) {
  const filter = path => !/^(?:\.(?:git|tmp)|reports|dist|src\/apps\/[^/]+\/dist)(?:\/|$)/.test(relative(source, path));
  for (const name of readdirSync(source)) {
    if (source === SITE && name === 'src') continue;
    const path = join(source, name);
    if (filter(path)) cpSync(path, join(target, name), { recursive: true, verbatimSymlinks: true, filter });
  }
  if (source === SITE) copySourceTree(target, ['src/apps', 'src/family']);
}

describe('build diagnostics', () => {
  let copy;

  before(() => {
    copy = mkdtempSync(join(tmpdir(), 'build-diagnostics-'));
    copyBuildSources(SITE, copy);
  });

  after(() => { if (copy) rmSync(copy, { recursive: true, force: true }); });

  function build(product, ...args) {
    return spawnSync(process.execPath, [openSourceFiles(copy).locate(`src/apps/${product}/build.mjs`), ...args], { cwd: copy, encoding: 'utf8' });
  }

  it('RP.01 keeps generated site reports out of scratch builds and preserves nested source', t => {
    const root = makeTree({
      'reports/frames/fixture.html': '<p>Captured report</p>',
      'scripts/reports/example.mjs': 'export const example = true;',
    });
    const target = makeTree();
    t.after(removeTrees);
    copyBuildSources(root, target);
    assert.ok(!existsSync(join(target, 'reports')), 'scratch build contains generated reports');
    assert.equal(readFileSync(join(target, 'scripts/reports/example.mjs'), 'utf8'), 'export const example = true;');
  });

  it('keeps the checked day in the Sunset page and out of its summary', () => {
    const day = '2026-11-26';
    const result = build('cloudsunset', `--checked-on=${day}`);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    assert.doesNotMatch(result.stdout + result.stderr, /\d{4}-\d{2}-\d{2}/);
    const page = readFileSync(join(copy, 'src/apps/cloudsunset/dist/cloudsunset/index.html'), 'utf8');
    assert.ok(page.includes(day));
  });

  it('reports missing System sound inputs relative to the site', () => {
    const result = build('system');
    assert.equal(result.status, 1, result.stdout + result.stderr);
    const messages = (result.stdout + result.stderr).split('\n').filter(line => line.includes('build its product first'));
    assert.ok(messages.length);
    for (const message of messages) {
      assert.ok(!message.includes(copy), message);
      assert.match(message, /no src\/apps\/[\w-]+\/dist\//);
    }
  });
});
