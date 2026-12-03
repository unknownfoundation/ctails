// Follow the normal command groups to the source and browser interface-word checks.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkFiles } from '../../../scripts/check/all.mjs';
import { siteGates } from '../../../scripts/run-gates.mjs';

const SITE = new URL('../../../', import.meta.url);

test('WC.04 check discovers the source scan and test reaches the state scan through browser acceptance', () => {
  const inspection = siteGates.check.find(gate => gate.name === 'checks');
  assert.deepEqual(inspection.args, ['scripts/check/all.mjs']);
  assert.ok(checkFiles(new URL('scripts/check/', SITE)).includes('interface-words.mjs'));
  assert.ok(siteGates.check.every(gate => !gate.args.some(arg => /addresses|interface-word.*states/.test(arg))));
  const browser = siteGates.test.find(gate => gate.name === 'browser');
  const result = spawnSync(process.execPath, [...browser.args, '--dry-run'], { cwd: SITE, encoding: 'utf8' });
  assert.equal(result.status, 0, result.stdout + result.stderr);
  const addressRunners = [...result.stdout.matchAll(/^\w+ addresses: node (src\/site\/tests\/addresses\/run\.mjs) /gm)];
  assert.equal(addressRunners.length, 4, result.stdout);
  const [runner] = new Set(addressRunners.map(([, path]) => path));
  const source = readFileSync(new URL(runner.slice('src/site/'.length), SITE), 'utf8');
  assert.match(source, /await runInterfaceWords\(/);
  const plannedWords = [...result.stdout.matchAll(/^address observation: (.+)$/gm)]
    .map(([, line]) => JSON.parse(line)).filter(row => row.status === 'planned' && row.kind === 'interface words');
  assert.deepEqual([...new Set(plannedWords.map(row => row.product))].sort(),
    ['cloudballoon', 'cloudforest', 'cloudsoup', 'cloudsunset', 'system']);
});

test('WC.06 the locales guide gives both check commands and their data provenance', () => {
  const guide = readFileSync(new URL('docs/family/locales.md', SITE), 'utf8');
  assert.match(guide, /npm --prefix src\/site run check -- interface-words/);
  const command = /node (src\/site\/tests\/addresses\/interface-words\/run\.mjs) all/.exec(guide);
  assert.ok(command);
  assert.ok(existsSync(new URL(command[1].slice('src/site/'.length), SITE)));
  assert.match(guide, /generated product records/i);
  assert.match(guide, /data-field/);
});
