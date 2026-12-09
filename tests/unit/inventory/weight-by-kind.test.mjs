// The same picture reached twice and a font in an imported sheet distinguish first-load totals.
import { writeFixtureMap } from '../../lib/roots.mjs';
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { renderScreenStyles } from '../../../scripts/build/css.mjs';
import { makeTree, removeTrees, runCheck } from '../checks/tree.mjs';

const tool = fileURLToPath(new URL('../../../scripts/inventory/weight-by-kind.mjs', import.meta.url));

function makeDeliveryTree(files) {
  const root = makeTree({ 'LICENSE': 'Code licence', 'LICENSE-CONTENT': 'Content licence', ...files });
  cpSync(new URL('../../../scripts/', import.meta.url), join(root, 'scripts'), { recursive: true });
  writeFixtureMap(root);
  return root;
}

function build(root, step, product) {
  const result = spawnSync(process.execPath, [join(root, 'scripts/build', `${step}.mjs`), product], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr + result.stdout);
}

describe('weight by kind', () => {
  after(removeTrees);
  it('accounts for every first-load file once and totals the bytes by kind', () => {
    const html = '<main><img src="a.svg"><script src="go.js"></script></main><link rel="stylesheet" href="/one.css"><link rel="preload" href="meta.json" as="fetch">';
    const css = '@import "two.css";';
    const imported = 'a{background:url(a.svg)} @font-face{src:url(face.woff2)}';
    const files = {'index.html':html, 'one.css':css,'two.css':imported,'meta.json':'{}','face.woff2':'font bytes','go.js':'go();','a.svg':'é'};
    const total = Buffer.byteLength(html + css + imported + 'go();é{}');
    const root = makeTree({...Object.fromEntries(Object.entries(files).map(([name,text]) => ['src/apps/soup/dist/' + name,text])),
      'scripts/check/weight/sites.json':['soup'], 'scripts/check/weight/budgets.json': { default: total, sites: {} }});
    const run = spawnSync(process.execPath, [tool,join(root,'src/apps/soup/dist/index.html')], {encoding:'utf8'});
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes('6 files including the page, ' + total + ' first-load bytes'));
    const delivered = [...run.stdout.matchAll(/^(html|stylesheet|script|picture|other)\t(\d+)\t(.+)$/gm)]
      .map(([, kind, bytes, file]) => [file, kind, Number(bytes)]).sort();
    assert.deepEqual(delivered, [
      ['a.svg', 'picture', 2],
      ['go.js', 'script', 5],
      ['index.html', 'html', Buffer.byteLength(html)],
      ['meta.json', 'other', 2],
      ['one.css', 'stylesheet', Buffer.byteLength(css)],
      ['two.css', 'stylesheet', Buffer.byteLength(imported)],
    ]);
    assert.match(run.stdout, /markup\t17\t1\timg/);
    assert.match(run.stdout, /script\t5\tgo.js/);
    assert.match(run.stdout, /picture\t2\ta.svg/);
    const sections = [...run.stdout.matchAll(/^html section\t(\d+)/gm)];
    assert.equal(sections.reduce((sum,match) => sum + Number(match[1]), 0), Buffer.byteLength(html));
    const kinds = [...run.stdout.matchAll(/^html kind\t(\d+)/gm)];
    assert.equal(kinds.reduce((sum,match) => sum + Number(match[1]), 0), Buffer.byteLength(html));
    const check = runCheck('weight',root);
    assert.equal(check.code, 0, check.stderr || check.lines.join('\n'));
    assert.ok(check.lines.some(line => line.includes('largest ' + total + ' bytes')));
    const totals = [...run.stdout.matchAll(/^total\t(\d+)\t(.+)$/gm)]
      .map(([, bytes, kind]) => [kind, Number(bytes)]).sort();
    assert.deepEqual(totals, [
      ['html', Buffer.byteLength(html)],
      ['other', 2],
      ['picture', 2],
      ['script', 5],
      ['stylesheet', Buffer.byteLength(css + imported)],
    ]);
    assert.equal(totals.reduce((sum, [, bytes]) => sum + bytes, 0), total);
  });

  it('reports only delivered stylesheet bytes even when their sources are known', () => {
    const app = 'src/apps/soup';
    const first = `${app}/components/first.css`;
    const second = `${app}/components/second.css`;
    const firstSource = '/* Keep this reason */\na { color: red; }';
    const secondSource = 'b {\n  color: blue;\n}';
    const html = '<link rel="stylesheet" href="main.css"><link rel="stylesheet" href="unlisted.css">';
    const unlisted = '/* ---------- src/apps/soup/components/old.css ---------- */\na{color:red}';
    const css = '/* Built stylesheet; not edited by hand. */\n@layer soup;\n' +
      `\n@layer soup {\n${firstSource}\n}\n\n@layer soup {\n${secondSource}\n}\n`;
    const root = makeDeliveryTree({
      [`${app}/build.json`]: { styles: { files: [first, second], layer: 'soup', out: 'main.css' } },
      [first]: firstSource,
      [second]: secondSource,
      [`${app}/dist/index.html`]: html,
      [`${app}/dist/unlisted.css`]: unlisted,
    });
    build(root, 'css', 'soup');
    build(root, 'dist', 'soup');
    assert.equal(readFileSync(join(root, app, 'dist/main.css'), 'utf8'), css);
    const run = spawnSync(process.execPath, [tool, join(root, app, 'dist/index.html')], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    assert.equal(readFileSync(join(root, app, 'dist/unlisted.css'), 'utf8'), unlisted);
    assert.ok(run.stdout.includes(`3 files including the page, ${Buffer.byteLength(html + css + unlisted)} first-load bytes`));
    assert.match(run.stdout, new RegExp(`^stylesheet\\t${Buffer.byteLength(css)}\\tmain\\.css$`, 'm'));
    assert.match(run.stdout, new RegExp(`^stylesheet\\t${Buffer.byteLength(unlisted)}\\tunlisted\\.css$`, 'm'));
    assert.deepEqual(run.stdout.split('\n').filter(line => /^css section\t/.test(line) ||
      [first, second, 'src/apps/soup/components/old.css'].some(source => line.includes(source)) ||
      (!line.startsWith('html section\t') && /\(head\)|\(not attributed\)/.test(line))), []);
  });

  it('the inventory ignores a stale delivery record beside a standalone distribution', () => {
    const root = makeTree({
      'src/apps/soup/dist/index.html': '<link rel="stylesheet" href="main.css">',
      'src/apps/soup/dist/main.css': 'a{color:red}',
    });
    const report = () => spawnSync(process.execPath, [tool, join(root, 'src/apps/soup/dist/index.html')], { encoding: 'utf8' });
    const clean = report();
    assert.equal(clean.status, 0, clean.stderr);
    assert.ok(clean.stdout.split('\n').includes('stylesheet\t12\tmain.css'));
    const folder = join(root, '.cache/build-records');
    mkdirSync(folder, { recursive: true });
    const stale = join(folder, 'soup.json');
    const corrupt = 'not JSON';
    writeFileSync(stale, corrupt);
    assert.equal(readFileSync(stale, 'utf8'), corrupt);
    const run = report();
    assert.equal(run.status, 0, run.stderr);
    assert.equal(run.stdout, clean.stdout);
    assert.equal(readFileSync(stale, 'utf8'), corrupt);
  });

  for (const file of ['components.css', 'screens.css', 'table.css']) {
    it(`reports the delivered ${file} bytes in the first-load total`, () => {
      const app = 'src/apps/cloudforest';
      const first = 'src/family/components/button/button.css';
      const second = `${app}/components/shared/page/page.css`;
      const firstSource = 'button{color:red}';
      const secondSource = 'main{background:blue}';
      const manifest = { styles: { files: [], layer: 'cloud', out: 'cloudforest/cloudforest.css' },
        screenStyles: { [file]: [first, second] } };
      const html = `<link rel="stylesheet" href="${file}">`;
      const root = makeDeliveryTree({
        [`${app}/build.json`]: manifest,
        [first]: firstSource,
        [second]: secondSource,
        [`${app}/dist/cloudforest/index.html`]: html,
      });
      const dist = join(root, app, 'dist/cloudforest');
      mkdirSync(dist, { recursive: true });
      const sheets = renderScreenStyles(manifest, root);
      assert.deepEqual(sheets.map(([name]) => name), [file]);
      const [[, css]] = sheets;
      writeFileSync(join(dist, file), css);
      build(root, 'dist', 'cloudforest');
      const run = spawnSync(process.execPath, [tool, join(dist, 'index.html')], { encoding: 'utf8' });
      assert.equal(run.status, 0, run.stderr);
      const total = Buffer.byteLength(html) + Buffer.byteLength(css);
      assert.ok(run.stdout.includes(`2 files including the page, ${total} first-load bytes`));
      assert.ok(run.stdout.split('\n').includes(`stylesheet\t${Buffer.byteLength(css)}\tcloudforest/${file}`));
    });
  }

  for (const containingProduct of ['cloudforest', 'system']) {
    it(`reports the delivered Forest stylesheet bytes from ${containingProduct}'s standalone distribution`, () => {
      const forest = 'src/apps/cloudforest';
      const first = 'src/family/components/button/button.css';
      const second = `${forest}/components/shared/page/page.css`;
      const firstSource = 'button{color:red}';
      const secondSource = 'main{background:blue}';
      const manifest = { styles: { files: [], layer: 'cloud', out: 'cloudforest/cloudforest.css' },
        screenStyles: { 'table.css': [first, second] } };
      const containingApp = `src/apps/${containingProduct}`;
      const html = '<link rel="stylesheet" href="../cloudforest/table.css">';
      const page = `${containingApp}/dist/${containingProduct}/index.html`;
      const root = makeDeliveryTree({
        [`${forest}/build.json`]: manifest,
        'src/apps/system/build.json': { styles: { files: ['src/apps/system/system.css'], layer: 'cloud', out: 'system/system.css' } },
        'src/apps/system/system.css': 'body{color:green}',
        [first]: firstSource,
        [second]: secondSource,
        [page]: html,
      });
      const dist = join(root, forest, 'dist/cloudforest');
      mkdirSync(dist, { recursive: true });
      const [[file, css]] = renderScreenStyles(manifest, root);
      writeFileSync(join(dist, file), css);
      build(root, 'dist', containingProduct);
      const run = spawnSync(process.execPath, [tool, join(root, page)], { encoding: 'utf8' });
      assert.equal(run.status, 0, run.stderr);
      assert.ok(run.stdout.includes(`2 files including the page, ${Buffer.byteLength(html + css)} first-load bytes`));
      assert.ok(run.stdout.split('\n').includes(`stylesheet\t${Buffer.byteLength(css)}\tcloudforest/${file}`));
    });
  }

});
