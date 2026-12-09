// Prove removed rows look up screens in the registry of the requested revision.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, existsSync } from 'node:fs';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { it } from 'node:test';
import { makeTree, removeTrees } from '../checks/tree.mjs';

const add = fileURLToPath(new URL('../../../scripts/changes/add.mjs', import.meta.url));
const frame = 'frames/cloudsunset-001-before-360.png';
// Model two Git trees with different registry locations and states. Other Git operations use the real tool.
const git = `#!/bin/sh
if [ "$3" = show ]; then
  case "$4" in
    current:src/cloudsunset/pages.json) printf '%s' '{"states":[{"page":"cloudsunset/index.html","state":"?current"}]}' ;;
    earlier:src/apps/cloudsunset/pages.json) printf '%s' '{"states":[{"page":"cloudsunset/index.html","state":"?earlier"}]}' ;;
    *) printf '%s\\n' "no file $4" >&2; exit 128 ;;
  esac
else
  PATH="$GIT_FIXTURE_PATH" exec git "$@"
fi
`;

for (const revision of ['earlier', 'current']) {
  it(`a removed row finds the screen in the ${revision} revision's registry`, t => {
    const root = makeTree({ 'git': git, [frame]: 'existing frame' });
    t.after(removeTrees);
    chmodSync(join(root, 'git'), 0o755);
    const journal = join(root, 'journal.json');
    const result = spawnSync(process.execPath, [add, journal, '--site=cloudsunset', `--screen=cloudsunset/index.html?${revision}`,
      '--kind=removed', '--what=the screen', '--was=visible', '--why=removed', `--before=${revision}`], {
      cwd: root, encoding: 'utf8', env: { ...process.env, PATH: root + delimiter + process.env.PATH, GIT_FIXTURE_PATH: process.env.PATH },
    });
    assert.equal(result.status, 2, result.stderr);
    // A registered screen gets past the registry lookup to the existing-frame guard, before any browser run.
    assert.equal(result.stderr.trim(), `changes add: ${frame}: a frame of that name is already beside the journal; it is not written over`);
    assert.equal(existsSync(journal), false);
  });
}
