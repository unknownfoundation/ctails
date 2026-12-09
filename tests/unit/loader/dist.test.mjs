// The budget of a page's first load as the build holds it (scripts/build/dist.mjs with parts.mjs), run on a small
// repository made in a temporary folder. Claims, from the mechanism's rule:
//   1. every page is weighed with everything it loads, the files a stylesheet names included, whichever page was
//      built first and however many pages share the stylesheet.
//   2. the fonts are not in the weight.
//   3. a site whose build.json names no parts is not weighed.
import { resolveSourceUrl, writeFixtureMap } from '../../lib/roots.mjs';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, copyFileSync, cpSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { runInNewContext } from 'node:vm';
import { fixtureGit } from '../checks/tree.mjs';

const FIVE_HUNDRED_KILOBYTES = 512000;
const HEAVY = 'x'.repeat(FIVE_HUNDRED_KILOBYTES);
const PART = "window.FamilyParts.register('alpha', { q: [1] });\n";

const pageOf = (head) => `<!doctype html><html><head>${head}</head><body></body></html>`;

// a site `a` with two pages that share a stylesheet, which names `sharedFile` (a path from the stylesheet)
function makeRepository({ sharedFile, withParts = true }) {
  const root = mkdtempSync(join(tmpdir(), 'dist-test-'));
  cpSync(new URL('../../../scripts/', import.meta.url), join(root, 'scripts'), { recursive: true });
  writeFileSync(join(root, 'scripts/check/weight/budgets.json'), JSON.stringify({ default: FIVE_HUNDRED_KILOBYTES, sites: {} }));
  writeFixtureMap(root);
  mkdirSync(join(root, 'src/apps', 'a'), { recursive: true });
  mkdirSync(join(root, 'src/apps', 'a', 'dist', 'a'), { recursive: true });
  mkdirSync(join(root, 'src/family', 'assets', 'fonts'), { recursive: true });
  const build = withParts ? { parts: { out: 'a/parts', files: [{ name: 'alpha', source: 'src/apps/a/alpha.js' }] } } : {};
  writeFileSync(join(root, 'src/apps', 'a', 'build.json'), JSON.stringify(build));
  writeFileSync(join(root, 'src/apps', 'a', 'alpha.js'), PART);
  writeFileSync(join(root, 'src/apps', 'a', 'shared.css'), `@font-face { src: url(${sharedFile}); }`);
  writeFileSync(join(root, 'src/apps', 'a', 'big.png'), HEAVY);
  writeFileSync(join(root, 'src/family', 'assets', 'fonts', 'face.woff2'), HEAVY);
  writeFileSync(join(root, 'src/family', 'assets', 'fonts', 'ofl.txt'), 'Font copyright and licence');
  writeFileSync(join(root, 'LICENSE'), 'Code copyright and licence');
  writeFileSync(join(root, 'LICENSE-CONTENT'), 'Text copyright and licence');
  for (const name of ['one', 'two']) writeFileSync(join(root, 'src/apps', 'a', 'dist', 'a', `${name}.html`), pageOf('<link rel="stylesheet" href="shared.css">'));
  return root;
}
function runDist(root, mode) {
  const env = { ...process.env };
  delete env.SITE_REVIEW_ADDRESSES;
  if (mode) env.SITE_REVIEW_ADDRESSES = mode;
  return spawnSync(process.execPath, [join(root, 'scripts', 'build', 'dist.mjs'), 'a'], { encoding: 'utf8', env });
}

describe('the budget of a first load, as the build holds it', () => {
  it('ships lazy images but weighs the same first-load bytes as the inventory', t => {
    const root = makeRepository({ sharedFile: '../family/fonts/face.woff2' });
    t.after(() => rmSync(root, { recursive: true }));
    const dist = join(root, 'src/apps/a/dist');
    const page = join(dist, 'a/one.html');
    const html = pageOf('<img loading="lazy" src="big.png"><link rel="stylesheet" href="shared.css">');
    writeFileSync(page, html);
    const result = runDist(root);
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.equal(readFileSync(join(dist, 'a/big.png'), 'utf8'), HEAVY);
    const inventory = spawnSync(process.execPath, [join(root, 'scripts/inventory/weight-by-kind.mjs'), page], { encoding: 'utf8' });
    assert.equal(inventory.status, 0, inventory.stderr);
    const expected = Buffer.byteLength(html) + Buffer.byteLength('@font-face { src: url(../family/fonts/face.woff2); }');
    assert.match(inventory.stdout, new RegExp(`2 files including the page, ${expected} first-load bytes`));
    writeFileSync(join(root, 'scripts/check/weight/budgets.json'), JSON.stringify({ default: expected - 1, sites: {} }));
    const overweight = runDist(root);
    assert.equal(overweight.status, 1);
    assert.match(overweight.stderr, new RegExp(`a/one.html: its first load is ${expected} bytes`));
  });
  for (const [name, ignored] of [['ignored', true], ['unignored', false]]) {
    it(`copies another site's built resource only from the source population (${name} app)`, t => {
      const root = makeRepository({ sharedFile: 'big.png', withParts: false });
      t.after(() => rmSync(root, { recursive: true }));
      cpSync(new URL('../../../scripts/', import.meta.url), join(root, 'scripts'), { recursive: true });
      writeFixtureMap(root);
  writeFixtureMap(root);
      const other = join(root, 'src/apps/other');
      const resource = '<svg xmlns="http://www.w3.org/2000/svg"/>';
      mkdirSync(join(other, 'dist/other'), { recursive: true });
      writeFileSync(join(other, 'build.json'), '{}');
      writeFileSync(join(other, 'dist/other/mark.svg'), resource);
      writeFileSync(join(root, '.gitignore'), ignored ? 'src/apps/other/\n' : 'dist/\n');
      fixtureGit(root, 'init', '--quiet');
      const dist = join(root, 'src/apps/a/dist');
      writeFileSync(join(dist, 'a/one.html'), pageOf('<img src="../other/mark.svg">'));
      const shipped = join(dist, 'other/mark.svg');
      assert.equal(existsSync(shipped), false);
      const result = runDist(root);
      if (ignored) {
        assert.equal(result.status, 1, result.stdout + result.stderr);
        assert.match(result.stderr, /^dist: no source for other\/mark.svg$/m);
        assert.equal(existsSync(shipped), false);
      } else {
        assert.equal(result.status, 0, result.stdout + result.stderr);
        assert.equal(readFileSync(shipped, 'utf8'), resource);
      }
    });
  }

  it('each of two pages that share a stylesheet is weighed with the files the stylesheet names', () => {
    const root = makeRepository({ sharedFile: 'big.png' });
    try {
      const run = runDist(root);
      assert.equal(run.status, 1);
      assert.match(run.stderr, /dist: a\/one\.html: its first load is \d+ bytes without the fonts/);
      assert.match(run.stderr, /dist: a\/two\.html: its first load is \d+ bytes without the fonts/);
    } finally { rmSync(root, { recursive: true }); }
  });

  it('the fonts a shared stylesheet names are not in the weight of either page', () => {
    const root = makeRepository({ sharedFile: '../family/fonts/face.woff2' });
    try {
      const run = runDist(root);
      assert.equal(run.status, 0, run.stderr);
      assert.match(run.stdout, /dist a: 2 pages, \d+ files, 1 part, 0 pruned, 0 faults/);
    } finally { rmSync(root, { recursive: true }); }
  });

  it('ships the copyright and licence notices with a product that bundles fonts', t => {
    const root = makeRepository({ sharedFile: '../family/fonts/face.woff2', withParts: false });
    t.after(() => rmSync(root, { recursive: true }));
    const run = runDist(root);
    assert.equal(run.status, 0, run.stderr);
    const dist = join(root, 'src/apps', 'a', 'dist', 'family');
    assert.equal(readFileSync(join(dist, 'fonts', 'ofl.txt'), 'utf8'), 'Font copyright and licence');
    assert.equal(readFileSync(join(dist, 'LICENSE'), 'utf8'), 'Code copyright and licence');
    assert.equal(readFileSync(join(dist, 'LICENSE-CONTENT'), 'utf8'), 'Text copyright and licence');
  });

  it('RR.01 a page that requests the family press ships an asset that reads mute only in a review build', t => {
    const root = makeRepository({ sharedFile: '../family/fonts/face.woff2' });
    t.after(() => rmSync(root, { recursive: true }));
    const family = join(root, 'src/family');
    for (const path of ['features/sound.js', 'features/sound-player.js', 'features/sound/sound-synthesis.js', 'features/press-sound.js', 'config/sounds.json']) {
      mkdirSync(join(family, path.slice(0, path.lastIndexOf('/'))), { recursive: true });
      copyFileSync(resolveSourceUrl('src/family/' + path), join(family, path));
    }
    const dist = join(root, 'src/apps/a/dist');
    const requested = '../family/sound/press.js';
    writeFileSync(join(dist, 'a/one.html'), pageOf('<script src="' + requested + '"></script>'));
    for (const [mode, audible] of [[undefined, true], ['1', false]]) {
      const result = runDist(root, mode);
      assert.equal(result.status, 0, result.stderr);
      const window = {};
      runInNewContext(readFileSync(join(dist, 'a', requested), 'utf8'), {
        window, URLSearchParams, location: { search: '?sound=off' }, localStorage: { getItem: () => null },
        document: { documentElement: {}, querySelector: () => null, addEventListener() {} },
      });
      assert.equal(window.FamilySound.isOn(), audible);
    }
  });

  it('a site that names no parts is not weighed, however heavy its pages', () => {
    const root = makeRepository({ sharedFile: 'big.png', withParts: false });
    try {
      const run = runDist(root);
      assert.equal(run.status, 0, run.stderr);
      assert.doesNotMatch(run.stdout, /part/);
    } finally { rmSync(root, { recursive: true }); }
  });
});
