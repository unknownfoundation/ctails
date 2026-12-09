// The sound sheet warns when the family's switch source is unavailable.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
import { it } from 'node:test';
import { resolveSourcePath } from '../../lib/roots.mjs';
import { readSoundSwitchKey as switchKey } from '../../../src/apps/system/build/sounds.mjs';

it('a missing family sound source warns and gives an empty switch key', t => {
  const sound = resolveSourcePath('src/family/features/sound.js');
  const exists = fs.existsSync;
  const stat = fs.statSync;
  assert.notEqual(switchKey(), '');
  t.mock.method(fs, 'existsSync', path => path === sound ? false : exists(path));
  t.mock.method(fs, 'statSync', (path, options) => path === sound ? undefined : stat(path, options));
  syncBuiltinESMExports();
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); });
  const warning = t.mock.method(console, 'error', () => {});
  assert.equal(switchKey(), '');
  assert.deepEqual(warning.mock.calls.map(call => call.arguments), [['build: no src/family/features/sound.js: build its product first']]);
});
