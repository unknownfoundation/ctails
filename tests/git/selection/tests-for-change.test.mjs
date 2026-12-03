// Select tests and checks for isolated source, registry and documentation changes.
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { it } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../../../scripts/test/tests-for-change.mjs', import.meta.url));

function fixture(t, siteFolder = '') {
  const root = mkdtempSync(join(tmpdir(), 'test-selection-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  function writeAt(path, value) {
    const file = join(root, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, value);
  }
  const write = (path, value) => writeAt(join(siteFolder, path), value);
  const git = (...args) => execFileSync('git', ['-C', root, ...args], { encoding: 'utf8' }).trim();
  git('init', '-q');
  for (const site of ['cloudballoon', 'cloudsoup']) {
    const styles = { files: site === 'cloudballoon' ? ['src/family/page.css'] : [] };
    const scripts = { parts: ['src/apps/' + site + '/lib/engine.mjs'] };
    write('src/apps/' + site + '/build.json', JSON.stringify({ styles, scripts }));
    write('src/apps/' + site + '/lib/engine.mjs', 'export const draw = () => 1;');

    write('tests/unit/' + site + '/state.mjs', "export { draw } from '../../../src/apps/" + site + "/lib/engine.mjs';");
    write('tests/unit/' + site + '/advance.test.mjs', "import { draw } from './state.mjs';");
    if (site === 'cloudballoon') write('tests/unit/' + site + '/bundle.test.mjs', '// Copy the browser bundle.');
    write('tests/unit/' + site + '/unrelated.test.mjs', '// A different subject.');
  }
  write('src/family/page.css', 'p { color: red; }');
  write('docs/repository/testing.md', '# Testing');
  for (const path of [
    'tests/integration/checks/product-records.test.mjs',
    'tests/unit/build/site.test.mjs',
    'tests/unit/cloudforest/bundle.test.mjs',
    'tests/unit/family/keyboard.test.mjs',
    'tests/unit/family/storage-ownership.test.mjs',
    'tests/unit/scripts/forest-run-game.test.mjs',
    'tests/unit/scripts/forest-run-report.test.mjs',
    'tests/unit/scripts/forest-runs.test.mjs',
  ]) write(path, '// Required by the selection rules.');
  git('add', '.');
  const tree = git('write-tree');
  const run = (...args) => spawnSync(process.execPath, [SCRIPT, '--root=' + join(root, siteFolder), ...args],
    { encoding: 'utf8' });
  return { git, root, run, tree, write, writeAt };
}

it('an engine change selects transitive consumers and the browser bundle for its own product', t => {
  const { run, tree, write } = fixture(t);
  write('src/apps/cloudballoon/lib/engine.mjs', 'export const draw = () => 2;');
  const result = run(tree, '--json');
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.deepEqual(plan.units, ['tests/unit/cloudballoon/advance.test.mjs', 'tests/unit/cloudballoon/bundle.test.mjs']);
  assert.deepEqual(plan.build, ['cloudballoon']);
  assert.ok(plan.browser.some(row => row.runner === 'presses' && row.site === 'cloudballoon'));
  assert.ok(plan.browser.every(row => row.site === 'cloudballoon'));
});

for (const [site, pageTest] of [
  ['cloudsunset', 'page.build.mjs'],
  ['cloudsoup', 'page-script.build.mjs'],
]) {
  it(`a page script change selects the existing page tests for ${site}`, t => {
    const { git, run, write } = fixture(t);
    const script = 'src/apps/' + site + '/features/page.js';
    const test = 'tests/unit/' + site + '/' + pageTest;
    write('src/apps/' + site + '/build.json', JSON.stringify({ scripts: { parts: [script] } }));
    write(script, 'const page = 1;');
    write(test, '// Exercises the built page script.');
    git('add', '.');
    const tree = git('write-tree');
    write(script, 'const page = 2;');

    const result = run(tree, '--json');
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout).units, [test]);
  });
}

it('a page script change fails when the product’s required bundle test is missing', t => {
  const { git, root, run, write } = fixture(t);
  const bundle = 'tests/unit/cloudballoon/bundle.test.mjs';
  git('rm', '--cached', bundle);
  rmSync(join(root, bundle));
  const tree = git('write-tree');
  write('src/apps/cloudballoon/lib/engine.mjs', 'export const draw = () => 2;');

  const result = run(tree, '--json');
  assert.equal(result.status, 2, result.stderr + result.stdout);
  assert.equal(result.stderr.trim(), 'tests-for-change: ' + bundle + ': missing test file');
  assert.equal(result.stdout, '');
});

it('N012 selects the nested test that reaches a changed shared builder through a second builder', t => {
  const { git, run, write } = fixture(t);
  write('scripts/build/page-content.mjs', 'export const title = "Before";');
  write('scripts/build/render-page.mjs', `import { createRequire } from 'node:module';
    const require = createRequire(import.meta.url);
    export const title = require('./page-content.mjs').title;`);
  const consumer = 'tests/unit/cloudballoon/nested/render.test.mjs';
  write(consumer, "import { title } from '../../../../scripts/build/render-page.mjs';");
  write('tests/unit/cloudsoup/nested/render.test.mjs', "import { draw } from '../state.mjs';");
  git('add', '.');
  const tree = git('write-tree');
  write('scripts/build/page-content.mjs', 'export const title = "After";');

  const result = run(tree, '--json');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).units, [consumer]);
});

it('selects a nested integration test for a change reached through its imports', t => {
  const { git, run, write } = fixture(t);
  const test = 'tests/integration/build/nested/records.test.mjs';
  const subject = 'scripts/build/records.mjs';
  write(subject, 'export const records = [];');
  write('tests/integration/build/records.mjs', "export { records } from '../../../scripts/build/records.mjs';");
  write(test, "import { records } from '../records.mjs';");
  write('tests/integration/build/nested/unrelated.test.mjs', '// A different build.');
  git('add', '.');
  const tree = git('write-tree');
  write(subject, 'export const records = [null];');

  const result = run(tree, '--json');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).units, [test]);
});

it('SC.02 refuses a missing test named by a selection rule', t => {
  const { git, root, run, write } = fixture(t);
  const path = 'tests/integration/checks/product-records.test.mjs';
  git('rm', '--cached', path);
  rmSync(join(root, path));
  const tree = git('write-tree');
  write('src/apps/cloudballoon/data/quiz.json', '{}');
  const missing = run(tree, '--json');
  assert.equal(missing.status, 2, missing.stderr + missing.stdout);
  assert.ok(missing.stderr.includes(path + ': missing test file'), missing.stderr);
  assert.equal(missing.stdout, '');

  write(path, '// Checks every product record.');
  const present = run(tree, '--json');
  assert.equal(present.status, 0, present.stderr);
  assert.deepEqual(JSON.parse(present.stdout).units, [path]);
});

it('SC.02 names a tracked test missing from the working tree even when other tests are present', t => {
  const { root, run, tree } = fixture(t);
  const path = 'tests/unit/cloudsoup/advance.test.mjs';
  rmSync(join(root, path));
  const missing = run(tree, '--json');
  assert.equal(missing.status, 2, missing.stderr + missing.stdout);
  assert.ok(missing.stderr.includes(path + ': missing test file'), missing.stderr);
});

it('SC.02 leaves removed source files and test helpers out of the missing-test check', t => {
  const { git, root, run, write } = fixture(t);
  const source = 'src/apps/cloudballoon/lib/obsolete.mjs';
  const helper = 'tests/unit/cloudballoon/obsolete-fixture.mjs';
  for (const path of [source, helper]) write(path, '// Standalone fixture.');
  git('add', '.');
  const tree = git('write-tree');
  for (const path of [source, helper]) rmSync(join(root, path));

  const result = run(tree, '--json');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).files, [source, helper]);
});

for (const input of [
  'scripts/check/product-records.mjs',
  'scripts/check/product-records/files.mjs',
  'scripts/check/all.mjs',
  'scripts/build/schema.mjs',
  'src/apps/cloudballoon/data/areas/storage.json',
  'src/apps/cloudsoup/data/schemas/area.schema.json',
  'src/apps/cloudforest/content/seats.json',
  'src/apps/cloudsunset/config/entry-icons.json',
  'src/apps/cloudsoup/pages.json',
  'src/family/assets/fonts/fonts.css',
  'src/family/assets/icons/service.svg',
]) {
  it('selects the product records integration test when ' + input + ' changes', t => {
    const { git, run, write } = fixture(t);
    const test = 'tests/integration/checks/product-records.test.mjs';
    write(test, "new URL('../../../scripts/check/all.mjs', import.meta.url);");
    write('tests/integration/checks/other.test.mjs', '// A different check.');
    write('scripts/check/product-records.mjs', "import './product-records/files.mjs';");
    write('scripts/check/product-records/files.mjs', "import '../../build/schema.mjs';");
    write('scripts/check/all.mjs', '// Runs each requested check.');
    if (!input.startsWith('scripts/check/')) write(input, '{}');
    git('add', '.');
    const tree = git('write-tree');
    write(input, '// Changed');

    const result = run(tree, '--json');
    assert.equal(result.status, 0, result.stderr);
    const expected = [test];
    assert.deepEqual(JSON.parse(result.stdout).units, expected);

    const commands = run(tree);
    assert.equal(commands.status, 0, commands.stderr);
    assert.ok(commands.stdout.split('\n').includes('npm run test:file -- ' + expected.join(' ')), commands.stdout);
  });
}

it('a shared stylesheet selects whole-product address checks and visual runs for manifest consumers', t => {
  const { git, run, tree, write } = fixture(t);
  write('src/family/page.css', 'p { color: blue; }');
  git('add', '.');
  const end = git('write-tree');
  write('docs/repository/testing.md', '# Changed in the working tree');
  const result = run(tree + '..' + end, '--json');
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.deepEqual(plan.files, ['src/family/page.css']);
  assert.deepEqual(plan.build, ['cloudballoon', 'cloudsoup']);
  assert.deepEqual(plan.units, []);
  assert.deepEqual(plan.browser, [
    { runner: 'addresses', site: 'cloudballoon' }, { runner: 'addresses', site: 'cloudsoup' },
    ...['frames', 'geometry', 'motion'].map(runner => ({ runner, site: 'cloudballoon' })),
  ]);
});

it('a README edit selects the documentation and mentions checks and no site work', t => {
  const { run, tree, write } = fixture(t);
  write('README.md', '# Run only what the change touches');
  const result = run(tree, '--json');
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.deepEqual(plan.checks, [{ name: 'docpaths' }, { name: 'docs' }, { name: 'mentions' }]);
  assert.deepEqual(plan.build, []);
  assert.deepEqual(plan.units, []);
  assert.deepEqual(plan.browser, []);
});

for (const [path, generators] of [
  ['src/family/consts/keyboard.json', ['cloudballoon', 'cloudsoup']],
  ['src/family/storage-keys.json', ['family']],
]) {
  it(`F-11 selects docs and docpaths when only ${path} changes`, t => {
    const { git, run, write } = fixture(t);
    write(path, '{}');
    git('add', '.');
    const tree = git('write-tree');
    write(path, '{\n}');

    const result = run(tree, '--json');
    assert.equal(result.status, 0, result.stderr);
    const plan = JSON.parse(result.stdout);
    assert.deepEqual(plan.files, [path]);
    assert.deepEqual(plan.generate, generators);
    assert.deepEqual(plan.checks.filter(({ name }) => name === 'docs' || name === 'docpaths'), [
      { name: 'docpaths' }, { name: 'docs' },
    ]);
  });
}

it('selects the mentions check for source, schema and fixture comments', t => {
  for (const [path, comment] of [
    ['scripts/build/entries.mjs', '// Entry points'],
    ['src/apps/cloudsoup/data/schemas/fixture.schema.json', '{"$comment":"Test records"}'],
    ['tests/geometry/fixtures/dist/marker.html', '<!-- Marker -->']
  ]) {
    const { run, tree, write } = fixture(t);
    write(path, comment);
    const result = run(tree, '--json');
    assert.equal(result.status, 0, result.stderr);
    assert.ok(JSON.parse(result.stdout).checks.some(row => row.name === 'mentions'), path);
  }
});

it('RP.01 selects changed-address reports and uses them for browser runs at 360 px', t => {
  const { run, tree, write } = fixture(t);
  write('src/apps/cloudballoon/data/quiz.json', '{}');
  write('src/apps/cloudsoup/locales/site.json', '{}');
  const result = run(tree);
  assert.equal(result.status, 0, result.stderr);
  const commands = result.stdout.trim().split('\n');
  assert.ok(commands.includes('npm run test:changed-pages -- cloudballoon --against="$REFERENCE" --list=reports/addresses/changed-cloudballoon.txt'));
  assert.deepEqual(commands.filter(line => line.startsWith('npm run browser:')), [
    'npm run browser:addresses -- cloudballoon',
    'npm run browser:addresses -- cloudsoup',
    'npm run browser:frames -- cloudballoon --all --only=reports/addresses/changed-cloudballoon.txt --against="$REFERENCE" --views=360',
    'npm run browser:frames -- cloudsoup --all --only=reports/addresses/changed-cloudsoup.txt --against="$REFERENCE" --views=360',
    'npm run browser:geometry -- cloudballoon --only=reports/addresses/changed-cloudballoon.txt --views=360',
    'npm run browser:geometry -- cloudsoup --only=reports/addresses/changed-cloudsoup.txt --views=360',
    'npm run browser:presses -- cloudballoon --only=reports/addresses/changed-cloudballoon.txt --against="$REFERENCE" --views=360',
    'npm run browser:presses -- cloudsoup --only=reports/addresses/changed-cloudsoup.txt --against="$REFERENCE" --views=360'
  ]);
});

it('generated quiz data selects local build, test and check commands', t => {
  const { run, tree, write } = fixture(t);
  write('src/apps/cloudballoon/data/quiz.json', '{}');
  write('tests/unit/cloudballoon/page-build.build.mjs', '// The built quiz.');
  const result = run(tree);
  assert.equal(result.status, 0, result.stderr);
  const commands = result.stdout.trim().split('\n');
  assert.ok(commands.includes('npm run build:product -- cloudballoon'));
  assert.ok(commands.includes('npm run test:file -- tests/integration/checks/product-records.test.mjs tests/unit/cloudballoon/page-build.build.mjs'));
  assert.ok(commands.includes('npm run check -- balloon-catalogue cloudballoon'));
  assert.ok(commands.includes('npm run check -- texts cloudballoon'));
  assert.deepEqual(Object.keys(JSON.parse(run(tree, '--json').stdout)).sort(),
    ['assemble', 'browser', 'build', 'checks', 'compare', 'files', 'generate', 'measure', 'units']);
});

it('prints the prerequisites before test paths and quotes path arguments for the shell', t => {
  const { git, run, write } = fixture(t);
  write('tests/unit/cloudballoon/area checks/quiz.build.mjs', '// The built quiz.');
  git('add', '.');
  const tree = git('write-tree');
  write('src/apps/cloudballoon/data/quiz.json', '{}');
  const result = run(tree);
  assert.equal(result.status, 0, result.stderr);
  const commands = result.stdout.trim().split('\n');
  const test = "npm run test:file -- tests/integration/checks/product-records.test.mjs 'tests/unit/cloudballoon/area checks/quiz.build.mjs'";
  assert.ok(commands.includes(test), result.stdout);
  assert.ok(commands.indexOf('npm run build:product -- cloudballoon') < commands.indexOf(test));
  const list = 'npm run test:changed-pages -- cloudballoon --against="$REFERENCE" --list=reports/addresses/changed-cloudballoon.txt';
  assert.ok(commands.includes(list), result.stdout);
  assert.ok(commands.indexOf(list) < commands.findIndex(command => command.startsWith('npm run browser:')));
});

it('changes to area names and task IDs select the checks that read those records', t => {
  const { run, tree, write } = fixture(t);
  write('src/apps/cloudballoon/data/areas/fixture.json', '{}');
  write('src/apps/cloudballoon/data/task-ids.json', '[]');
  const result = run(tree);
  assert.equal(result.status, 0, result.stderr);
  const commands = result.stdout.trim().split('\n');
  assert.ok(commands.includes('npm run check -- areas'));
  assert.ok(commands.includes('npm run check -- supplements cloudballoon'));
});

it('limits changed paths to the site inside a larger checkout', t => {
  const { run, tree, write, writeAt } = fixture(t, 'products/site');
  const path = 'src/apps/cloudballoon/lib/engine.mjs';
  write(path, 'export const draw = () => 2;');
  writeAt('data/cloudsoup/example.json', '{}');
  writeAt('scripts/build/site.mjs', '// Sibling assembly.');
  const result = run(tree, '--json');
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.deepEqual(plan.files, [path]);
  assert.equal(plan.assemble, false);
});

it('selects local test import chains without following imports outside the site', t => {
  const { git, root, run, write, writeAt } = fixture(t, 'products/site');
  const path = 'src/apps/cloudballoon/lib/engine.mjs';
  writeAt('outside.mjs', "import './" + path + "';");
  symlinkSync('../../outside.mjs', join(root, 'products/site/bridge.mjs'));
  write('tests/unit/cloudballoon/outside.test.mjs', "import '../../../bridge.mjs';");
  git('add', '.');
  const tree = git('write-tree');
  write(path, 'export const draw = () => 2;');
  const result = run(tree, '--json');
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout).units,
    ['tests/unit/cloudballoon/advance.test.mjs', 'tests/unit/cloudballoon/bundle.test.mjs']);
});

it('builds the public products before assembly and checks the assembled links', t => {
  const { git, run, write } = fixture(t);
  for (const site of ['cloudforest', 'cloudsunset', 'system']) write('src/apps/' + site + '/build.json', '{}');
  git('add', '.');
  const tree = git('write-tree');
  write('scripts/build/site.mjs', '// Assemble the app builds.');
  const result = run(tree);
  assert.equal(result.status, 0, result.stderr);
  const commands = result.stdout.trim().split('\n').filter(command =>
    command.startsWith('npm run build:') || command.startsWith('npm run check -- links'));
  assert.deepEqual(commands, [
    'npm run build:product -- cloudballoon',
    'npm run build:product -- cloudforest',
    'npm run build:product -- cloudsoup',
    'npm run build:product -- cloudsunset',
    'npm run build:assemble',
    'npm run check -- links --assembled=dist',
  ]);
});

it('a renamed app source prints the byte comparison from the site root', t => {
  const { git, run, tree } = fixture(t);
  git('mv', 'src/apps/cloudballoon/lib/engine.mjs', 'src/apps/cloudballoon/lib/render.mjs');
  const result = run(tree);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(result.stdout.trim().split('\n').includes('npm run test:pages -- cloudballoon --against="$REFERENCE" --strict'));
});

it('C08 credits a cross-product rename to both names and keeps adds and deletes distinct', t => {
  const { git, root, run, tree, write } = fixture(t);
  const oldPath = 'src/apps/cloudballoon/lib/engine.mjs';
  const newPath = 'src/apps/cloudsoup/lib/balloon-engine.mjs';
  const compare = () => {
    const result = run(tree);
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim().split('\n').filter(command => command.startsWith('npm run test:pages -- '));
  };
  git('mv', oldPath, newPath);
  assert.deepEqual(compare(), [
    'npm run test:pages -- cloudballoon --against="$REFERENCE" --strict',
    'npm run test:pages -- cloudsoup --against="$REFERENCE" --strict',
  ]);

  rmSync(join(root, newPath));
  write(newPath, 'export const resize = (width) => width + 1234567890;');
  git('add', '--', newPath);
  assert.deepEqual(compare(), []);
});

it('a Forest interface change selects its table suite once as a browser run', t => {
  const { git, run, write } = fixture(t);
  write('src/apps/cloudforest/build.json', '{}');
  write('tests/table/nested/setup.test.mjs', '// The built table in Chrome');
  git('add', '.');
  const tree = git('write-tree');
  write('src/apps/cloudforest/features/table.js', '// Table controls');
  write('src/apps/cloudforest/components/table/table.css', 'button { color: blue; }');
  write('src/apps/cloudsoup/features/search.js', '// Search controls');
  const result = run(tree, '--json');
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.deepEqual(plan.browser.filter(row => row.runner === 'table'), [{ runner: 'table', site: 'cloudforest' }]);
  assert.ok(!plan.units.includes('tests/table/nested/setup.test.mjs'));

  const commands = run(tree).stdout.trim().split('\n');
  assert.equal(commands.filter(command => command ===
    'npm run browser:suite -- table').length, 1);
});

for (const [path, measures] of [
  ['src/apps/cloudforest/features/saved-game.mjs', []],
  ['src/apps/cloudforest/build/rules.mjs', ['cloudforest']],
  ['src/apps/cloudforest/data/deck/cards.json', ['cloudforest']],
  ['src/apps/cloudforest/data/deck/areas.json', ['cloudforest']],
  ['src/apps/cloudforest/data/deck/pages.json', []],
  ['src/apps/cloudforest/config/rules/ladder.json', ['cloudforest']],
  ['src/apps/cloudforest/lib/game-ladder.mjs', ['cloudforest']],
  ['src/apps/cloudforest/lib/game-flash.mjs', ['cloudforest']],
  ['scripts/lib/forest-run-game.mjs', ['cloudforest']]
]) {
  it(`CB.13 recommends played games for a runner input (${path})`, t => {
    const { git, run, write } = fixture(t);
    write('src/apps/cloudforest/build.json', '{}');
    git('add', '.');
    const tree = git('write-tree');
    write(path, '{}');
    const result = run(tree, '--json');
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(JSON.parse(result.stdout).measure, measures);
    const commands=run(tree);
    assert.equal(commands.status,0,commands.stderr);
    assert.equal(commands.stdout.includes('# Optional played games: npm run runs:forest'),Boolean(measures.length));
    assert.doesNotMatch(commands.stdout,/^npm run runs:forest/m);
  });
}

for (const path of [
  'src/apps/cloudballoon/features/start.js',
  'src/apps/cloudballoon/components/page/page.mjs',
  'src/apps/cloudballoon/components/page/page.css',
  'src/apps/cloudballoon/data/quiz.json',
  'src/apps/cloudballoon/pages.json',
]) {
  it('selects every address of the affected product for ' + path, t => {
    const { run, tree, write } = fixture(t);
    write(path, '{}');
    const result = run(tree, '--json');
    assert.equal(result.status, 0, result.stderr);
    const plan = JSON.parse(result.stdout);
    assert.deepEqual(plan.browser.filter(row => row.runner === 'addresses'), [
      { runner: 'addresses', site: 'cloudballoon' },
    ]);
    assert.ok(plan.build.includes('cloudballoon'));
    const commands = run(tree).stdout.trim().split('\n');
    assert.ok(commands.includes('npm run browser:addresses -- cloudballoon'));
  });
}

it('a family stylesheet selects the address gate of every public product', t => {
  const { git, run, write } = fixture(t);
  for (const site of ['cloudforest', 'cloudsunset', 'system']) write('src/apps/' + site + '/build.json', '{}');
  git('add', '.');
  const tree = git('write-tree');
  write('src/family/page.css', 'p { color: blue; }');
  const result = run(tree, '--json');
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  const products = ['cloudballoon', 'cloudforest', 'cloudsoup', 'cloudsunset'];
  assert.deepEqual(plan.browser.filter(row => row.runner === 'addresses').map(row => row.site), products);
  assert.deepEqual(plan.build, products);
});

it('SC.03 shared acceptance, loader and System changes select addresses for all public products', t => {
  const { git, run, write } = fixture(t);
  for (const site of ['cloudforest', 'cloudsunset', 'system']) write('src/apps/' + site + '/build.json', '{}');
  for (const path of ['scripts/test/accept.mjs', 'tests/loader/run.mjs', 'src/apps/system/build.json']) {
    git('add', '.');
    const tree = git('write-tree');
    write(path, '{}\n');
    const result = run(tree, '--json');
    assert.equal(result.status, 0, result.stderr);
    const plan = JSON.parse(result.stdout);
    const publicProducts = ['cloudballoon', 'cloudforest', 'cloudsoup', 'cloudsunset'];
    assert.deepEqual(plan.browser.filter(row => row.runner === 'addresses').map(row => row.site), publicProducts);
    assert.deepEqual(plan.build.filter(site => site !== 'system'), publicProducts);
  }
});
