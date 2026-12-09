// The build retains each logical source name even where the file has moved.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { it } from 'node:test';
import { ROOT, readApps, resolveScratchParent } from '../../../../scripts/build/places.mjs';
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { fixtureGit } from '../../checks/tree.mjs';

const OLD = 'src/family/locales/first.json';
const NEXT = 'src/family/locales/second.json';
const MOVED = 'src/shared/words/first-renamed.json';
const FOLDER = dirname(OLD);

function fixture(t, map, files = {}) {
  const root = mkdtempSync(join(resolveScratchParent(ROOT), 'source-files-'));
  t.after(() => rmSync(root, { recursive: true }));
  for (const [path, text] of Object.entries({ ...files, 'scripts/repository/source-locations.json': JSON.stringify(map) })) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

it('an empty map leaves a source at its logical path', t => {
  const root = fixture(t, { schemaVersion: 1, moved: {} }, { [OLD]: 'first' });
  const sources = openSourceFiles(root);
  assert.equal(sources.locate(OLD), join(root, OLD));
  assert.equal(sources.exists(OLD), true);
  assert.equal(sources.read(OLD, 'utf8'), 'first');
  assert.deepEqual(sources.list(FOLDER), [OLD]);
});

it('a relocated source retains its logical name when read and listed', t => {
  const root = fixture(t, { schemaVersion: 1, moved: { [OLD]: MOVED } }, { [MOVED]: 'first' });
  const sources = openSourceFiles(root);
  assert.equal(sources.locate(OLD), join(root, MOVED));
  assert.equal(sources.exists(OLD), true);
  assert.equal(sources.read(OLD, 'utf8'), 'first');
  assert.deepEqual(sources.list(FOLDER), [OLD]);
  assert.deepEqual(sources.list(dirname(MOVED)), []);
});

it('a missing unmapped source names the requested file when refused', t => {
  const root = fixture(t, { schemaVersion: 1, moved: {} });
  const sources = openSourceFiles(root);
  assert.equal(sources.exists(OLD), false);
  assert.throws(() => sources.locate(OLD), /missing source file: src\/family\/locales\/first\.json/);
  assert.throws(() => sources.read(OLD), /missing source file: src\/family\/locales\/first\.json/);
});

for (const [name, map, message] of [
  ['schema', { schemaVersion: 2, moved: {} }, /invalid source locations schema/],
  ['path', { schemaVersion: 1, moved: { [OLD]: '' } }, /invalid source path.*first\.json.*""/],
  ['logical path', { schemaVersion: 1, moved: { '../first.json': MOVED } }, /invalid source path.*\.\.\/first\.json.*first-renamed\.json/],
  ['repeated physical path', { schemaVersion: 1, moved: { [OLD]: MOVED, [NEXT]: MOVED } }, /repeated physical path.*first-renamed\.json.*first\.json.*second\.json/],
  ['key order', { schemaVersion: 1, moved: { [NEXT]: NEXT, [OLD]: MOVED } }, /unsorted logical paths/],
]) {
  it('refuses invalid map ' + name, t => {
    const root = fixture(t, map);
    assert.throws(() => openSourceFiles(root), message);
  });
}

it('mapped and unmapped files are listed together in their logical folder', t => {
  const root = fixture(t, { schemaVersion: 1, moved: { [OLD]: MOVED } }, { [MOVED]: 'first', [NEXT]: 'second' });
  const sources = openSourceFiles(root);
  assert.deepEqual(sources.list(FOLDER), [OLD, NEXT]);
  assert.equal(sources.read(OLD, 'utf8'), 'first');
  assert.equal(sources.read(NEXT, 'utf8'), 'second');
});

it('a physical target cannot be read as a second logical source', t => {
  const root = fixture(t, { schemaVersion: 1, moved: { [OLD]: NEXT } }, { [NEXT]: 'first' });
  const sources = openSourceFiles(root);
  const refusal = /second\.json is the new place of .*first\.json; read it as .*first\.json/;
  assert.throws(() => sources.locate(NEXT), refusal);
  assert.throws(() => sources.read(NEXT, 'utf8'), refusal);
  assert.throws(() => sources.exists(NEXT), refusal);
  assert.equal(sources.read(OLD, 'utf8'), 'first');
  assert.deepEqual(sources.list(FOLDER), [OLD]);
});

it('listing refuses a mapped file whose physical target is missing', t => {
  const root = fixture(t, { schemaVersion: 1, moved: { [OLD]: MOVED } }, { [NEXT]: 'second' });
  const sources = openSourceFiles(root);
  assert.throws(() => sources.list(FOLDER), /missing source file: .*first\.json/);
});

it('the Git population lists the moved and unmoved sources, not an ignored file', t => {
  const root = fixture(t, { schemaVersion: 1, moved: { [OLD]: MOVED } }, {
    [MOVED]: 'first', [NEXT]: 'second', [FOLDER + '/ignored.json']: 'ignored', '.gitignore': 'ignored.json\n',
  });
  fixtureGit(root, 'init', '-q');
  fixtureGit(root, 'add', '--', MOVED, NEXT, '.gitignore');
  assert.deepEqual(openSourceFiles(root).list(FOLDER), [OLD, NEXT]);
});

it('app discovery includes a site whose entire source has moved', t => {
  const root = fixture(t, { schemaVersion: 1, moved: { 'src/apps/demo/build.json': 'src/products/demo/manifest.json' } }, {
    'src/products/demo/manifest.json': '{}', 'src/apps/other/build.json': '{}',
  });
  assert.deepEqual(readApps(root, undefined, openSourceFiles(root)), ['demo', 'other']);
});
