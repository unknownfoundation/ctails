// The host's tree, built from four small product dists and their overlapping family assets.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdirSync, readFileSync, readdirSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { renderListScript } from '../../../scripts/build/parts.mjs';
import { addRobotsMeta } from '../../../scripts/build/robots.mjs';
import { assembleSite } from '../../../scripts/build/site.mjs';
import { makeTree, removeTrees, runCheck } from '../checks/tree.mjs';

const part = "window.FamilyParts.register('data', 'nested part');";
const parts = [{ name: 'data', file: 'data.js', bytes: Buffer.byteLength(part),
  checksum: createHash('sha256').update(JSON.stringify('nested part')).digest('hex') }];
const inlineCatalogue = areaIds => '<script type="application/json" id="catalogue">' +
  JSON.stringify({ areaIds: gzipSync(JSON.stringify(areaIds)).toString('base64'), rows: ['storage'] }) + '</script>';
const balloon = 'src/apps/cloudballoon/dist/cloudballoon';
const products = ['cloudsoup', 'cloudballoon', 'cloudforest', 'cloudsunset'];
const ROBOTS = 'User-agent: *\nDisallow: /\n\nUser-agent: FirstBot\nAllow: /\n\nUser-agent: SecondBot\nAllow: /\n';
const copyBuild = root => cpSync(new URL('../../../scripts/build/', import.meta.url), join(root, 'scripts/build'), { recursive: true });
const runBuild = (root, command, ...args) => spawnSync(process.execPath, [`scripts/build/${command}.mjs`, ...args],
  { cwd: root, encoding: 'utf8' });

it('N24.03 and N035 standalone rebuilding keeps consumed bytes and prunes an obsolete part exactly once', t => {
  const site = 'cloudsoup';
  const dist = `src/apps/${site}/dist`;
  const image = `${site}/owl.svg`;
  const retired = `${site}/parts/retired.js`;
  const owl = '<svg xmlns="http://www.w3.org/2000/svg"><title>Owl</title></svg>';
  const root = makeTree({
    [`${dist}/${site}/index.html`]: '<img src="owl.svg" alt="Owl">',
    [`${dist}/${retired}`]: 'unused part',
    [`src/apps/${site}/owl.svg`]: owl,
    [`src/apps/${site}/build.json`]: {},
    LICENSE: 'Code licence',
    'LICENSE-CONTENT': 'Content licence',
  });
  t.after(removeTrees);
  copyBuild(root);
  const expected = [`${site}/index.html`, image, 'family/LICENSE', 'family/LICENSE-CONTENT'];
  const directory = join(root, dist);
  for (const pruned of [1, 0]) {
    const result = runBuild(root, 'dist', site);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, new RegExp(`1 page, 3 files, ${pruned} pruned, 0 faults`));
    assert.deepEqual(readdirSync(directory, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile()).map(entry => relative(directory, join(entry.parentPath, entry.name))).sort(), expected);
    assert.deepEqual(readFileSync(join(root, dist, image)), Buffer.from(owl));
  }
});

function fixture() {
  const files = {
    'src/apps/system/dist/system/index.html': 'sheet',
    'src/family/config/robots-agents.json': { allowed: ['FirstBot', 'SecondBot'] },
  };
  for (const product of products) {
    const dist = `src/apps/${product}/dist`;
    files[`${dist}/${product}/index.html`] = product;
    files[`${dist}/${product}/parts/data.js`] = 'nested part';
    files[`${dist}/family/fonts/shared.woff2`] = 'same';
    files[`${dist}/family/logos/${product}.svg`] = product;
    files[`src/apps/${product}/pages.json`] = { pages: { [`${product}/index.html`]: {} } };
    files[`src/apps/${product}/build.json`] = {};
  }
  files[`${balloon}/index.html`] = 'cloudballoon' + inlineCatalogue({ storage: ['one', 'two'] });
  files['src/apps/cloudballoon/config/rules/quiz.json'] = { twoAnswersEnabled: true };
  files['src/apps/cloudballoon/data/catalogue.json'] = { areas: ['storage'], quizzes: [{ id: 'storage' }], smallestOfferedQuiz: 2 };
  files['src/apps/cloudballoon/data/areas/storage.json'] = { id: 'storage', questions: [{ id: 'one' }, { id: 'two' }] };
  files[`${balloon}/parts/data.js`] = part;
  files[`${balloon}/parts/parts.json`] = { parts };
  files[`${balloon}/parts/parts.js`] = renderListScript(parts);
  files['src/apps/cloudballoon/build.json'] = {
    parts: { out: 'cloudballoon/parts', files: [{ name: 'data', source: 'source.js' }] },
  };
  files['src/apps/cloudforest/pages.json'].pages['cloudforest/deck.html'] = {};
  files['src/apps/cloudforest/dist/cloudforest/deck.html'] = 'deck';
  const root = makeTree(files);
  return { root, out: join(root, 'dist') };
}

describe('the assembled site', () => {
  after(removeTrees);

  it('N036 assembly keeps both consumers of a shared asset and removes an obsolete page', () => {
    const { root, out } = fixture();
    copyBuild(root);
    for (const folder of ['scripts/lib', 'scripts/check/weight', 'src/family/locales']) {
      cpSync(new URL('../../../' + folder, import.meta.url), join(root, folder), { recursive: true });
    }
    mkdirSync(join(root, 'scripts/check'), { recursive: true });
    copyFileSync(new URL('../../../scripts/check/html.mjs', import.meta.url), join(root, 'scripts/check/html.mjs'));
    const asset = 'family/logos/mark.svg';
    const mark = '<svg xmlns="http://www.w3.org/2000/svg"><title>Mark</title></svg>';
    const consumers = ['cloudforest', 'cloudsoup'];
    const page = `<img src="../${asset}" alt="Mark">`;
    for (const product of consumers) {
      const dist = join(root, 'src/apps', product, 'dist');
      writeFileSync(join(dist, asset), mark);
      writeFileSync(join(dist, product, 'index.html'), page);
    }
    const retired = 'cloudforest/retired.html';
    const standalone = join(root, 'src/apps/cloudforest/dist', retired);
    writeFileSync(standalone, '<p>Retired</p>');

    const first = runBuild(root, 'site');
    assert.equal(first.status, 0, first.stderr);
    assert.ok(existsSync(join(out, retired)));
    unlinkSync(standalone);
    const second = runBuild(root, 'site');
    assert.equal(second.status, 0, second.stderr);
    assert.match(second.stdout, /^site: 4 products, \d+ family files, \d+ files total/m);
    assert.equal(existsSync(join(out, retired)), false);
    assert.equal(readFileSync(join(out, asset), 'utf8'), mark);
    for (const product of consumers) assert.equal(readFileSync(join(out, product, 'index.html'), 'utf8'), page);
  });

  it('copies the four product trees and the union of their family files once', () => {
    const { root, out } = fixture();
    const bytes = Buffer.from([0, 128, 255]);
    for (const product of products) writeFileSync(join(root, 'src/apps', product, 'dist/family/fonts/shared.woff2'), bytes);
    assembleSite(root, out);
    assert.deepEqual(readdirSync(out).sort(), [...products, 'index.html', 'family', '.ctales-build.json', 'robots.txt'].sort());
    for (const product of products) {
      assert.equal(readFileSync(join(out, product, 'index.html'), 'utf8'), product === 'cloudballoon' ? product + inlineCatalogue({ storage: ['one', 'two'] }) : product);
      assert.equal(readFileSync(join(out, product, 'parts/data.js'), 'utf8'), product === 'cloudballoon' ? part : 'nested part');
      assert.equal(readFileSync(join(out, 'family/logos', product + '.svg'), 'utf8'), product);
    }
    assert.deepEqual(readFileSync(join(out, 'family/fonts/shared.woff2')), bytes);
  });

  it('writes the crawler rules at the root with the same bytes on repeat assembly', () => {
    const { root, out } = fixture();
    for (const build of [1, 2]) {
      assembleSite(root, out);
      assert.equal(readFileSync(join(out, 'robots.txt'), 'utf8'), ROBOTS, 'assembly ' + build);
    }
    const html = readFileSync(join(out, 'index.html'), 'utf8');
    assert.match(html, /<meta name="robots" content="noindex, nofollow, noarchive, nosnippet">/);
    assert.match(html, /<meta name="FirstBot" content="index, follow">/);
    assert.match(html, /<meta name="SecondBot" content="index, follow">/);
  });

  it('reports the same delivered file bytes for a standalone and a custom assembly below a product', () => {
    const { root, out } = fixture();
    cpSync(new URL('../../../scripts/', import.meta.url), join(root, 'scripts'), { recursive: true });
    cpSync(new URL('../../../src/family/locales/', import.meta.url), join(root, 'src/family/locales'), { recursive: true });
    const forest = 'src/apps/cloudforest';
    const page = 'cloudforest/index.html';
    const address = 'cloudforest/packed.css';
    const source = `${forest}/source.css`;
    const html = '<link rel="stylesheet" href="packed.css">';
    const body = 'body{color:green}';
    const header = '/* Built stylesheet; not edited by hand. */\n@layer cloud;\n';
    const section = `\n@layer cloud {\n${body}\n}\n`;
    writeFileSync(join(root, 'LICENSE'), 'Code licence');
    writeFileSync(join(root, 'LICENSE-CONTENT'), 'Content licence');
    writeFileSync(join(root, source), body);
    writeFileSync(join(root, forest, 'build.json'), JSON.stringify({ styles: { files: [source], layer: 'cloud', out: address } }));
    writeFileSync(join(root, forest, 'dist', page), html);
    for (const command of ['css', 'dist']) {
      const run = runBuild(root, command, 'cloudforest');
      assert.equal(run.status, 0, run.stderr + run.stdout);
    }
    const inventory = dist => {
      const result = spawnSync(process.execPath, [join(root, 'scripts/inventory/weight-by-kind.mjs'), join(dist, page), `--dist=${dist}`],
        { cwd: root, encoding: 'utf8' });
      assert.equal(result.status, 0, result.stderr);
      assert.ok(result.stdout.includes(`2 files including the page, ${Buffer.byteLength(html + header + section)} first-load bytes`));
      assert.ok(result.stdout.split('\n').includes(`stylesheet\t${Buffer.byteLength(header + section)}\t${address}`));
      return result.stdout;
    };
    const standalone = inventory(join(root, forest, 'dist'));
    const assembly = join(root, 'src/apps/cloudsoup/assembled-probe');
    for (const destination of [out, assembly]) {
      const run = runBuild(root, 'site', `--out=${destination}`);
      assert.equal(run.status, 0, run.stderr + run.stdout);
      assert.equal(readFileSync(join(destination, address), 'utf8'), header + section);
      assert.equal(inventory(destination), standalone);
    }
  });

  it('a plain distribution writes the page and its dependencies without a delivery record', () => {
    const product = 'cloudsoup';
    const app = `src/apps/${product}`;
    const page = `${product}/index.html`;
    const asset = `${product}/owl.svg`;
    const html = '<img src="owl.svg" alt="Owl">';
    const owl = '<svg xmlns="http://www.w3.org/2000/svg"/>';
    const root = makeTree({
      [`${app}/build.json`]: {},
      [`${app}/dist/${page}`]: html,
      [`${app}/owl.svg`]: owl,
      LICENSE: 'Code licence',
      'LICENSE-CONTENT': 'Content licence',
    });
    copyBuild(root);
    assert.equal(existsSync(join(root, '.cache/build-records')), false);
    const run = runBuild(root, 'dist', product);
    assert.equal(run.status, 0, run.stderr + run.stdout);
    const dist = join(root, app, 'dist');
    assert.equal(readFileSync(join(dist, page), 'utf8'), html);
    assert.equal(readFileSync(join(dist, asset), 'utf8'), owl);
    assert.deepEqual(readdirSync(dist, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile()).map(entry => relative(dist, join(entry.parentPath, entry.name))).sort(),
    [page, asset, 'family/LICENSE', 'family/LICENSE-CONTENT'].sort());
    assert.equal(existsSync(join(root, '.cache/build-records')), false);
  });

  it('assembly writes only the existing hash inventory without delivery sources', () => {
    const { root, out } = fixture();
    assembleSite(root, out);
    assert.equal(readFileSync(join(out, 'cloudsoup/index.html'), 'utf8'), 'cloudsoup');
    const inventory = '.ctales-build.json';
    const files = readdirSync(out, { recursive: true, withFileTypes: true })
      .filter(entry => entry.isFile()).map(entry => relative(out, join(entry.parentPath, entry.name)))
      .filter(file => file !== inventory);
    const expected = Object.fromEntries(files.map(file => [file, createHash('sha256').update(readFileSync(join(out, file))).digest('hex')]));
    assert.deepEqual(JSON.parse(readFileSync(join(out, inventory), 'utf8')), expected);
    assert.equal(existsSync(join(root, '.cache/build-records')), false);
  });

  it('assembly ignores a stale delivery record beside the standalone distributions', () => {
    const { root, out } = fixture();
    assembleSite(root, out);
    assert.equal(readFileSync(join(out, 'cloudsoup/index.html'), 'utf8'), 'cloudsoup');
    const folder = join(root, '.cache/build-records');
    mkdirSync(folder, { recursive: true });
    const stale = join(folder, 'cloudsoup.json');
    const corrupt = 'not JSON';
    writeFileSync(stale, corrupt);
    assert.equal(readFileSync(stale, 'utf8'), corrupt);
    assembleSite(root, out);
    assert.equal(readFileSync(join(out, 'cloudsoup/index.html'), 'utf8'), 'cloudsoup');
    assert.equal(readFileSync(stale, 'utf8'), corrupt);
  });

  it('the common page writer refuses crawler metadata authored by a page', () => {
    const html = '<html><head>\n<meta charset="utf-8">\n<meta name="robots" content="noindex"></head><body></body></html>';
    assert.throws(() => addRobotsMeta(html, ['FirstBot']), /already present outside the family template/);
  });

  it('refreshes immediately and links by the same file-relative address with the product name', () => {
    const { root, out } = fixture();
    assembleSite(root, out);
    const index = join(out, 'index.html');
    const html = readFileSync(index, 'utf8');
    const href = html.match(/<a href="([^"]+)">Cloud Soup<\/a>/)?.[1];
    assert.equal(href, 'cloudsoup/index.html');
    assert.match(html, /<meta http-equiv="refresh" content="0;\s*url=cloudsoup\/index\.html">/i);
    assert.equal(readFileSync(new URL(href, pathToFileURL(index)), 'utf8'), 'cloudsoup');
  });

  it('names both sources of a family conflict and keeps the previous build intact', () => {
    const { root, out } = fixture();
    assembleSite(root, out);
    writeFileSync(join(root, 'src/apps/cloudsunset/dist/family/fonts/shared.woff2'), 'different');
    assert.throws(() => assembleSite(root, out), (error) => {
      assert.match(error.message, /family\/fonts\/shared\.woff2/);
      assert.match(error.message, /cloudsoup/);
      assert.match(error.message, /cloudsunset/);
      return true;
    });
    assert.equal(readFileSync(join(out, 'family/fonts/shared.woff2'), 'utf8'), 'same');
  });

  it('drops a retired file on rebuild and refuses a missing product home', () => {
    const { root, out } = fixture();
    assembleSite(root, out);
    unlinkSync(join(root, 'src/apps/cloudforest/dist/cloudforest/parts/data.js'));
    assembleSite(root, out);
    assert.equal(existsSync(join(out, 'cloudforest/parts/data.js')), false);
    unlinkSync(join(root, 'src/apps/cloudforest/dist/cloudforest/index.html'));
    assert.throws(() => assembleSite(root, out), /cloudforest.*index\.html/);
    assert.equal(readFileSync(join(out, 'cloudforest/index.html'), 'utf8'), 'cloudforest');
  });

  it('refuses a missing declared part and keeps the previous publication', () => {
    const { root, out } = fixture();
    assembleSite(root, out);
    unlinkSync(join(root, 'src/apps/cloudballoon/dist/cloudballoon/parts/data.js'));
    assert.throws(() => assembleSite(root, out), /missing.*cloudballoon\/parts\/data\.js/);
    assert.equal(readFileSync(join(out, 'cloudballoon/parts/data.js'), 'utf8'), part);
  });

  for (const index of ['parts.js', 'parts.json']) {
    it(`refuses a missing loader index (${index}) and keeps the previous publication`, () => {
      const { root, out } = fixture();
      assembleSite(root, out);
      unlinkSync(join(root, balloon, 'parts', index));
      assert.throws(() => assembleSite(root, out), new RegExp(`parts/${index}`));
      assert.ok(existsSync(join(out, 'cloudballoon/parts', index)));
    });
  }

  it('refuses a missing part named by the loader index', () => {
    const { root, out } = fixture();
    const missing = [{ ...parts[0], file: 'absent.js' }];
    writeFileSync(join(root, balloon, 'parts/parts.json'), JSON.stringify({ parts: missing }));
    writeFileSync(join(root, balloon, 'parts/parts.js'), renderListScript(missing));
    assert.throws(() => assembleSite(root, out), /parts\/absent\.js/);
    assert.equal(existsSync(out), false);
  });

  it('refuses a part that the loader index names but that does not parse', () => {
    const { root, out } = fixture();
    writeFileSync(join(root, balloon, 'parts/data.js'), 'invalid JavaScript(');
    assert.throws(() => assembleSite(root, out), /parts\/parts\.json: part data: its script throws/);
    assert.equal(existsSync(out), false);
  });

  for (const [kind, file] of [['scripts', 'balloon.js'], ['styles', 'balloon.css']]) {
    it(`refuses a missing declared output for ${kind}`, () => {
      const { root, out } = fixture();
      const path = join(root, 'src/apps/cloudballoon/build.json');
      const manifest = JSON.parse(readFileSync(path, 'utf8'));
      writeFileSync(path, JSON.stringify({ ...manifest, [kind]: { out: `cloudballoon/${file}` } }));
      assert.throws(() => assembleSite(root, out), new RegExp(file));
      assert.equal(existsSync(out), false);
    });
  }

  it('refuses a missing local page dependency', () => {
    const { root, out } = fixture();
    writeFileSync(join(root, balloon, 'index.html'), '<script src="sound.js"></script>');
    assert.throws(() => assembleSite(root, out), /cloudballoon\/sound\.js/);
    assert.equal(existsSync(out), false);
  });

  for (const ids of [['one', 'wrong'], ['two', 'one']]) {
    it(`refuses altered inline membership (${ids.join(', ')}) before replacing the publication`, () => {
      const { root, out } = fixture();
      assert.equal(runCheck('balloon-catalogue', root).code, 0);
      assembleSite(root, out);
      const published = readFileSync(join(out, 'cloudballoon/index.html'), 'utf8');
      writeFileSync(join(root, balloon, 'index.html'), inlineCatalogue({ storage: ids }));
      const check = runCheck('balloon-catalogue', root);
      assert.equal(check.code, 1);
      assert.match(check.lines.join('\n'), /inline catalogue: storage: question/);
      assert.throws(() => assembleSite(root, out), /catalogue.*storage/);
      assert.equal(readFileSync(join(out, 'cloudballoon/index.html'), 'utf8'), published);
    });
  }

  it('refuses an inline base64 catalogue the browser cannot decode', () => {
    const { root, out } = fixture();
    const html = inlineCatalogue({ storage: ['one', 'two'] }).replace('"areaIds":"', '"areaIds":"!');
    writeFileSync(join(root, balloon, 'index.html'), html);
    assert.equal(runCheck('balloon-catalogue', root).code, 1);
    assert.throws(() => assembleSite(root, out), /inline catalogue/);
  });

  it('refuses a missing declared page before publishing', () => {
    const { root, out } = fixture();
    unlinkSync(join(root, 'src/apps/cloudforest/dist/cloudforest/deck.html'));
    assert.throws(() => assembleSite(root, out), /missing.*cloudforest\/deck\.html/);
    assert.equal(existsSync(out), false);
  });

  for (const [label, plant] of [
    ['an extra file', (out) => writeFileSync(join(out, 'cloudsoup/notes.txt'), 'keep')],
    ['a replaced file', (out) => writeFileSync(join(out, 'cloudsoup/index.html'), 'keep')],
    ['an extra directory', (out) => mkdirSync(join(out, 'extras'))],
    ['a symlink', (out, root) => symlinkSync(join(root, 'src/apps'), join(out, 'extras'))],
  ]) {
    it(`refuses ${label} inside an existing publication`, () => {
      const { root, out } = fixture();
      assembleSite(root, out);
      plant(out, root);
      const files = readdirSync(out, { recursive: true }).sort();
      const home = readFileSync(join(out, 'cloudsoup/index.html'));
      assert.throws(() => assembleSite(root, out), /output must be empty or contain a CTales build/);
      assert.deepEqual(readdirSync(out, { recursive: true }).sort(), files);
      assert.deepEqual(readFileSync(join(out, 'cloudsoup/index.html')), home);
    });
  }

  it('leaves an unrelated destination and the app inputs intact', () => {
    const { root } = fixture();
    const elsewhere = makeTree({ 'keep.txt': 'keep' });
    assert.throws(() => assembleSite(root, elsewhere), /output must be empty or contain a CTales build/);
    assert.equal(readFileSync(join(elsewhere, 'keep.txt'), 'utf8'), 'keep');
    const dist = join(root, 'src/apps/cloudsoup/dist');
    assert.throws(() => assembleSite(root, join(dist, 'copy')), /output overlaps/);
    assert.equal(existsSync(join(dist, 'copy')), false);
  });
});
