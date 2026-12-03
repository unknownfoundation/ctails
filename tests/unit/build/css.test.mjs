// A bundle's section label stays stable when the family folder moves.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { it } from 'node:test';
import { makeTree, removeTrees } from '../checks/tree.mjs';

it('N032 a stylesheet failure stops the product build before resource copying', t => {
  const sentinel = 'resource-copy.txt';
  const root = makeTree({
    'src/apps/cloudsoup/build.json': { styles: { files: ['src/family/missing.css'], layer: 'cloudsoup', out: 'style.css' } },
    'src/apps/cloudsoup/build.mjs': 'console.log("page stage ran");',
    'scripts/build/dist.mjs': `import { writeFileSync } from 'node:fs'; writeFileSync('${sentinel}', 'resources ran');`,
    [sentinel]: 'previous resources',
  });
  t.after(removeTrees);
  for (const file of ['build.mjs', 'css.mjs', 'places.mjs', 'node-version.mjs']) {
    copyFileSync(new URL(`../../../scripts/build/${file}`, import.meta.url), join(root, 'scripts/build', file));
  }
  const build = () => spawnSync(process.execPath, ['scripts/build/build.mjs', 'cloudsoup'], { cwd: root, encoding: 'utf8' });
  const refused = build();
  assert.equal(readFileSync(join(root, sentinel), 'utf8'), 'previous resources');
  assert.equal(refused.status, 1, refused.stderr);
  assert.match(refused.stdout, /page stage ran/);
  assert.match(refused.stderr, /family\/missing\.css/);

  mkdirSync(join(root, 'src/family'), { recursive: true });
  writeFileSync(join(root, 'src/family/missing.css'), 'p { color: red; }');
  const passed = build();
  assert.equal(passed.status, 0, passed.stderr);
  assert.equal(readFileSync(join(root, sentinel), 'utf8'), 'resources ran');
});

it('N033 keeps the configured stylesheet order and writes the same bytes on repeat builds', t => {
  const site = 'cloudsoup';
  const first = 'src/family/z.css';
  const second = 'src/family/a.css';
  const root = makeTree({
    [first]: '.first { color: red; }',
    [second]: '.second { color: blue; }',
    [`src/apps/${site}/build.json`]: { styles: { files: [first, second], layer: site, out: 'style.css' } },
  });
  t.after(removeTrees);
  const script = 'scripts/build/css.mjs';
  mkdirSync(join(root, 'scripts/build'), { recursive: true });
  copyFileSync(new URL('../../../' + script, import.meta.url), join(root, script));
  const build = () => {
    const result = spawnSync(process.execPath, [script, site], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /2 sources in one layer.*0 faults/);
    return readFileSync(join(root, `src/apps/${site}/dist/style.css`));
  };
  const css = build();
  assert.deepEqual(css.toString().match(/color:\s*(?:red|blue)/g), ['color: red', 'color: blue']);
  assert.deepEqual(build(), css);
});

it('emits the same CSS bytes from both family stylesheet locations', t => {
  const site = 'cloudsoup';
  const app = 'src/apps/' + site;
  const css = 'family/chip/chip.css';
  const root = makeTree({
    ['packages/' + css]: 'p { color: red; }',
    'packages/family/chip/chip.motion.css': 'p { transition: color 1s; }',
    [app + '/build.json']: '{}'
  });
  t.after(removeTrees);
  const scripts = join(root, 'scripts/build');
  mkdirSync(scripts, { recursive: true });
  const builder = join(scripts, 'css.mjs');
  copyFileSync(new URL('../../../scripts/build/css.mjs', import.meta.url), builder);

  function bundle(path) {
    writeFileSync(join(root, app, 'build.json'), JSON.stringify({
      styles: { files: [path], layer: site, out: 'style.css' }
    }));
    const run = spawnSync(process.execPath, [builder, site], { encoding: 'utf8' });
    assert.equal(run.status, 0, run.stderr);
    return readFileSync(join(root, app, 'dist/style.css'));
  }

  const reference = bundle('packages/' + css);
  assert.match(reference.toString(), /\bpackages\/family\/chip\/chip\.motion\.css\b/);
  mkdirSync(join(root, 'src'), { recursive: true });
  renameSync(join(root, 'packages/family'), join(root, 'src/family'));
  assert.deepEqual(bundle('src/' + css), reference);
});
