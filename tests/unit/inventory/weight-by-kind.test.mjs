// The same stylesheet reached twice, a font and an image in an imported sheet plant distinct first-load totals.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { makeTree, removeTrees, runCheck } from '../checks/tree.mjs';

const tool = fileURLToPath(new URL('../../../scripts/inventory/weight-by-kind.mjs', import.meta.url));
describe('weight by kind', () => {
  after(removeTrees);
  it('accounts for each byte once and attributes the styles, markup, script and picture', () => {
    const html = '<main><img src="a.svg"><script src="go.js"></script></main><link rel="stylesheet" href="/one.css">';
    const css = '@import "two.css";';
    const section = '/* ---------- src/apps/soup/components/test.css ---------- */';
    const body = '\n  a{background:url(a.svg)} @font-face{src:url(face.woff2)}';
    const files = {'index.html':html, 'one.css':css,'two.css':section + body,'face.woff2':'font bytes','go.js':'go();','a.svg':'é'};
    const total = Buffer.byteLength(html + css + section + body + 'go();é');
    const root = makeTree({...Object.fromEntries(Object.entries(files).map(([name,text]) => ['src/apps/soup/dist/' + name,text])),
      'scripts/check/weight/sites.json':['soup'], 'scripts/check/weight/budgets.json': { default: total, sites: {} }});
    const run = spawnSync(process.execPath, [tool,join(root,'src/apps/soup/dist/index.html')], {encoding:'utf8'});
    assert.equal(run.status, 0, run.stderr);
    assert.ok(run.stdout.includes('5 files including the page, ' + total + ' first-load bytes'));
    assert.ok(run.stdout.includes(section.length + ' comment bytes\t2 indentation bytes\tsrc/apps/soup/components/test.css'));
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
  });
});
