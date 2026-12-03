// Revision comparisons need Git and tar on the command path.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { reportFixture } from '../../lib/report-fixture.mjs';
import { roots } from '../../lib/roots.mjs';

const SCRIPT = fileURLToPath(new URL('../../../scripts/test/changed-pages.mjs', import.meta.url));

function write(root, path, bytes) {
  const file = join(root, path);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, bytes);
}

it('reads a Git build tree at the site root and fails for an unbuilt reference', t => {
  const root = mkdtempSync(join(tmpdir(), 'page-reference-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  write(root, 'src/apps/fixture/pages.json', '{}');
  write(root, 'src/apps/fixture/dist/index.html', '<p>Before</p>');
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  git('init', '-q');
  git('add', '.');
  const reference = git('write-tree').trim();
  write(root, 'src/apps/fixture/dist/index.html', '<p>After</p>');
  const run = against => spawnSync(process.execPath, [SCRIPT, 'fixture', '--root=' + root, '--against=' + against],
    { encoding: 'utf8' });
  const good = run(reference);
  assert.equal(good.status, 0, good.stderr);
  assert.equal(good.stdout, 'index.html\n');
  const missing = run(join(root, 'unknown'));
  assert.equal(missing.status, 2);
  assert.match(missing.stderr, /reference|revision/i);
});

it('reads only the local Git build tree when the site is inside a larger checkout', t => {
  const root = mkdtempSync(join(tmpdir(), 'page-reference-scope-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const site = join(root, 'products/site');
  write(root, 'src/apps/fixture/dist/index.html', '<p>Other build</p>');
  write(site, 'src/apps/fixture/pages.json', '{}');
  write(site, 'src/apps/fixture/dist/index.html', '<p>Local build</p>');
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  git('init', '-q');
  git('add', '.');
  const reference = git('write-tree').trim();
  const result = spawnSync(process.execPath, [SCRIPT, 'fixture', '--root=' + site, '--against=' + reference],
    { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, /1 pages compared, 0 changed, 0 gone/);
});

it('every comparison uses a prepared reference and refuses a source-only revision', t => {
  const root = mkdtempSync(join(tmpdir(), 'unbuilt-reference-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const site = 'cloudsoup';
  write(root, 'src/apps/cloudsoup/pages.json', '{"states":[]}');
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' });
  git('init', '-q');
  git('add', '.');
  const source = git('write-tree').trim();
  write(root, 'src/apps/cloudsoup/dist/index.html', '<p>Before</p>');
  git('add', '.');
  const built = git('write-tree').trim();
  write(root, 'src/apps/cloudsoup/dist/index.html', '<p>After</p>');

  const output = join(reportFixture(t, 'addresses'), 'changed.txt');
  const base = new URL('../../', import.meta.url);
  for (const [file, args, exit] of [
    [SCRIPT, [], 0],
    [fileURLToPath(new URL('pages/run.mjs', base)), ['--strict'], 1],
    [fileURLToPath(new URL('pages/same-tree.mjs', base)), ['--list=' + output], 0]
  ]) {
    const run = reference => spawnSync(process.execPath, [file, site, '--root=' + root, '--against=' + reference, ...args], { encoding: 'utf8' });
    const unbuilt = run(source);
    assert.equal(unbuilt.status, 2, unbuilt.stdout + unbuilt.stderr);
    assert.match(unbuilt.stderr, /reference.+no built HTML.+prepared/i);
    const compared = run(built);
    assert.equal(compared.status, exit, compared.stdout + compared.stderr);
  }
  assert.throws(() => roots(site, ['--root=' + root, '--against=' + source]), /no built HTML.+prepared/i);
  const opened = roots(site, ['--root=' + root, '--against=' + built]);
  try {
    assert.equal(readFileSync(opened.a.path('index.html'), 'utf8'), '<p>Before</p>');
  } finally { opened.done(); }
  assert.equal(readFileSync(output, 'utf8'), 'index.html\n');
});

it('N013 selects both published pages that consume a changed deferred image', t => {
  const root = mkdtempSync(join(tmpdir(), 'deferred-page-image-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const reference = join(root, 'reference');
  const candidate = join(root, 'candidate');
  const dist = 'src/apps/cloudsoup/dist/';
  const consumers = ['cloudsoup/areas/storage/index.html', 'cloudsoup/services/object-storage/index.html'];
  const image = 'cloudsoup/icons/storage.svg';
  for (const tree of [reference, candidate]) {
    write(tree, 'src/apps/cloudsoup/pages.json', '{}');
    write(tree, dist + consumers[0], '<img loading="lazy" src="../../icons/storage.svg?size=small" alt="">');
    write(tree, dist + consumers[1], '<img loading="lazy" src="/cloudsoup/icons/storage.svg" alt="">');
    write(tree, dist + 'cloudsoup/terms/index.html', '<img loading="lazy" src="../icons/terms.svg" alt="">');
    write(tree, dist + image, '<svg></svg>');
    write(tree, dist + 'cloudsoup/icons/terms.svg', '<svg></svg>');
  }
  const compare = () => spawnSync(process.execPath, [
    SCRIPT, 'cloudsoup', '--root=' + candidate, '--against=' + reference
  ], { encoding: 'utf8' });
  const unchanged = compare();
  assert.equal(unchanged.status, 0, unchanged.stderr);
  assert.equal(unchanged.stdout, '');

  write(candidate, dist + image, '<svg><title>Storage</title></svg>');
  const changed = compare();
  assert.equal(changed.status, 0, changed.stderr);
  assert.deepEqual(changed.stdout.trimEnd().split('\n'), consumers);
  assert.match(changed.stderr, /^changed-pages: 3 pages compared, 2 changed, 0 gone$/m);
});
