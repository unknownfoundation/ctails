// The scale reader follows the same logical-to-physical location contract as the build.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { it } from 'node:test';
import { copySourceFolder, writeFixtureMap } from '../../lib/roots.mjs';
import { copySourceFiles, makeTree, removeTrees } from '../checks/tree.mjs';

it('audits a supported spacing step from the relocated family scale', t => {
  const logicalScale = 'src/family/tokens/scale.tokens.json';
  const physicalScale = 'src/shared/tokens/scale.tokens.json';
  const root = makeTree({
    [physicalScale]: { items: [{ tokens: [{ name: '--s-1', $value: '0.5rem' }] }] },
    'src/apps/cloudsoup/dist/cloudsoup/cloudsoup.css': 'p { padding: 0.5rem; }',
  });
  t.after(removeTrees);
  copySourceFiles(root);
  writeFixtureMap(root, { [logicalScale]: physicalScale });
  for (const folder of ['tools', 'build']) {
    const source = join('src/apps/system', folder);
    copySourceFolder(source, join(root, source));
  }
  const audit = spawnSync(process.execPath, [join(root, 'src/apps/system/tools/audit.mjs'), '--only=cloudsoup', '--totals'], { encoding: 'utf8' });
  assert.equal(audit.status, 0, audit.stderr || audit.error?.message);
  assert.equal(audit.stdout.trim(), 'audit: 1 sites, uses/off-scale: Cloud Soup 1/0');
});
