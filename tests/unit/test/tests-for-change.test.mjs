// A changed generator selects the product registries that belong to the source population.
import { SELECTION_RULES } from '../../../scripts/test/selection-map.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fixtureGit, makeTree, removeTrees } from '../checks/tree.mjs';

function commitFixture(root) {
  fixtureGit(root, 'init', '--quiet');
  fixtureGit(root, 'add', '--', '.');
  fixtureGit(root, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.com', 'commit', '-qm', 'Initial');
}

function selectPlan(root) {
  const selector = new URL('../../../scripts/test/tests-for-change.mjs', import.meta.url).pathname;
  const result = spawnSync(process.execPath, [selector, '--root=' + root, '--json'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  return JSON.parse(result.stdout);
}

describe('tests for change', () => {
  after(removeTrees);

  for (const [name, ignored, targets] of [
    ['ignored', true, ['soup', 'family', 'repository']],
    ['unignored', false, ['local', 'soup', 'family', 'repository']],
  ]) it(`selects generated guides only from the source population (${name} app)`, () => {
    const generator = 'scripts/generate/docs.mjs';
    const root = makeTree({
      '.gitignore': ignored ? 'src/local/\n' : '',
      'src/soup/build.json': {},
      'src/local/build.json': {},
      [generator]: '// Render the guides.\n',
    });
    commitFixture(root);
    appendFileSync(join(root, generator), '// Read the registries.\n');
    const plan = selectPlan(root);
    assert.deepEqual(plan.files, [generator]);
    assert.deepEqual(plan.generate, targets);
  });

  it('selects stylesheet checks for a Cloud Soup condition-only change', () => {
    const conditions = 'src/cloudsoup/config/conditions.json';
    const root = makeTree({
      'src/cloudsoup/build.json': {},
      'tests/integration/checks/product-records.test.mjs': '',
      [conditions]: [{ name: 'q-narrow', predicate: '(max-width: 63.99em)' }],
    });
    commitFixture(root);
    writeFileSync(join(root, conditions), JSON.stringify([{ name: 'q-narrow', predicate: '(max-width: 62em)' }]));
    const plan = selectPlan(root);
    assert.deepEqual(plan.files, [conditions]);
    const stylesheetChecks = ['assets', 'magic', 'window-shadow-token', 'wrapped-paint'];
    assert.deepEqual(plan.checks.filter(({ name }) => stylesheetChecks.includes(name)), [
      { name: 'assets' },
      { name: 'magic', site: 'cloudsoup' },
      { name: 'window-shadow-token', site: 'cloudsoup' },
      { name: 'wrapped-paint', site: 'cloudsoup' },
    ]);
  });

  it('selects Forest runtime proof when its separate board-view builder changes', () => {
    const builder='src/cloudforest/build.mjs';
    const entry='src/cloudforest/board-entry.mjs';
    const deferred='src/cloudforest/board-views-entry.mjs';
    const root=makeTree({
      'src/cloudforest/build.json':{scripts:{entry,deferred:{entry:deferred,out:'cloudforest/board-views.js'}}},
      [entry]:'export function startPage() {}',
      [deferred]:'export function startBoardViews() {}',
      [builder]:'// Build the separate board views.',
      'tests/unit/cloudforest/bundle.test.mjs':'',
    });
    commitFixture(root);
    appendFileSync(join(root,builder),'\n// A changed board output.\n');
    const plan = selectPlan(root);
    assert.ok(plan.units.includes('tests/unit/cloudforest/bundle.test.mjs'));
    assert.deepEqual(plan.browser.filter(row=>['frames','presses','motion'].includes(row.runner)).map(row=>row.runner),['frames','motion','presses']);
    assert.deepEqual(plan.build,['cloudforest']);
  });
});

it('a public product module entry selects its registered addresses', () => {
  const addressRule = SELECTION_RULES.find(rule => rule.browser?.includes('addresses') && rule.match?.test('src/cloudballoon/pages.json'));
  assert.ok(addressRule.match.test('src/cloudballoon/quiz-page.mjs'));
  assert.ok(addressRule.match.test('src/cloudballoon/pages.json'));
  assert.equal(addressRule.match.test('tests/unit/cloudballoon/startup.test.mjs'), false);
});


it("selects creature press proof when creature motion alone changes", t => {
  t.after(removeTrees);
  const motion = "src/cloudforest/managers/scene/creature-motion.mjs";
  const proof = "tests/unit/cloudforest/creature-press.test.mjs";
  const entry = "src/cloudforest/board-entry.mjs";
  const root = makeTree({
    "src/cloudforest/build.json": { scripts: { entry } },
    [entry]: `import { bindCreatures } from "./managers/scene/creature-motion.mjs"; export function startPage() { bindCreatures(); }`,
    [motion]: "export function bindCreatures() {}",
    [proof]: readFileSync(new URL("../cloudforest/creature-press.test.mjs", import.meta.url), "utf8"),
    "tests/unit/cloudforest/bundle.test.mjs": "",
  });
  commitFixture(root);
  appendFileSync(join(root, motion), "\n// Change creature motion.");
  const plan = selectPlan(root);
  assert.deepEqual(plan.files, [motion]);
  assert.ok(plan.units.includes(proof), plan.units.join("\n"));
});
