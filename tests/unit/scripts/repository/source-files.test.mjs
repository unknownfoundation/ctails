// Source readers use a physical path, never a forwarding name.
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { it } from 'node:test';
import { ROOT, readApps, resolveScratchParent } from '../../../../scripts/build/places.mjs';
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { fixtureGit } from '../../checks/tree.mjs';

const FIRST = 'src/shared/locales/first.json';
const SECOND = 'src/shared/locales/second.json';
const FOLDER = dirname(FIRST);
const RETIRED = 'src/family/locales/first.json';

function fixture(t, files = {}) {
  const root = mkdtempSync(join(resolveScratchParent(ROOT), 'source-files-'));
  t.after(() => rmSync(root, { recursive: true }));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}

function oldMap() {
  return JSON.stringify({ schemaVersion: 1, moved: { [RETIRED]: FIRST } });
}

it('a reader names and lists the file at its real path', t => {
  const root = fixture(t, { [FIRST]: 'first', 'scripts/repository/source-locations.json': oldMap() });
  const sources = openSourceFiles(root);
  assert.equal(sources.locate(FIRST), join(root, FIRST));
  assert.equal(sources.exists(FIRST), true);
  assert.equal(sources.read(FIRST, 'utf8'), 'first');
  assert.deepEqual(sources.list(FOLDER), [FIRST]);
});

it('a missing physical path fails even if an obsolete map names an existing file', t => {
  const root = fixture(t, { [FIRST]: 'first', 'scripts/repository/source-locations.json': oldMap() });
  const sources = openSourceFiles(root);
  assert.equal(sources.exists(RETIRED), false);
  assert.throws(() => sources.locate(RETIRED), /missing source file: src\/family\/locales\/first\.json/);
  assert.throws(() => sources.read(RETIRED), /missing source file: src\/family\/locales\/first\.json/);
});

it('a missing unmapped source names the requested file when refused', t => {
  const root = fixture(t);
  const sources = openSourceFiles(root);
  assert.equal(sources.exists(FIRST), false);
  assert.throws(() => sources.locate(FIRST), /missing source file: src\/shared\/locales\/first\.json/);
  assert.throws(() => sources.read(FIRST), /missing source file: src\/shared\/locales\/first\.json/);
});

it('the Git population lists only the real source files, not an ignored file', t => {
  const root = fixture(t, {
    [FIRST]: 'first', [SECOND]: 'second', [FOLDER + '/ignored.json']: 'ignored', '.gitignore': 'ignored.json\n',
  });
  fixtureGit(root, 'init', '-q');
  fixtureGit(root, 'add', '--', FIRST, SECOND, '.gitignore');
  assert.deepEqual(openSourceFiles(root).list(FOLDER), [FIRST, SECOND]);
});

it('app discovery lists physical product folders and standalone built products, not the family', t => {
  const root = fixture(t, { 'src/demo/build.json': '{}', 'src/other/build.json': '{}',
    'src/shared/locales/first.json': '{}', 'src/family/features/loader.js': '',
    'src/apps/old/dist/old/index.html': '' });
  assert.deepEqual(readApps(root, undefined, openSourceFiles(root)), ['demo', 'old', 'other']);
});
