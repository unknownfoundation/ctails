// A changed generator selects the product registries that belong to the source population.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, describe, it } from 'node:test';
import { fixtureGit, makeTree, removeTrees } from '../checks/tree.mjs';

describe('tests for change', () => {
  after(removeTrees);

  for (const [name, ignored, targets] of [
    ['ignored', true, ['soup', 'family', 'repository']],
    ['unignored', false, ['local', 'soup', 'family', 'repository']],
  ]) it(`selects generated guides only from the source population (${name} app)`, () => {
    const generator = 'scripts/generate/docs.mjs';
    const root = makeTree({
      '.gitignore': ignored ? 'src/apps/local/\n' : '',
      'src/apps/soup/build.json': {},
      'src/apps/local/build.json': {},
      [generator]: '// Render the guides.\n',
    });
    fixtureGit(root, 'init', '--quiet');
    fixtureGit(root, 'add', '--', '.');
    fixtureGit(root, '-c', 'user.name=Fixture', '-c', 'user.email=fixture@example.com', 'commit', '-qm', 'Initial');
    appendFileSync(join(root, generator), '// Read the registries.\n');
    const selector = new URL('../../../scripts/test/tests-for-change.mjs', import.meta.url).pathname;
    const result = spawnSync(process.execPath, [selector, '--root=' + root, '--json'], { encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    const plan = JSON.parse(result.stdout);
    assert.deepEqual(plan.files, [generator]);
    assert.deepEqual(plan.generate, targets);
  });
});
