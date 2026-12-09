// A copied system renderer reads its own sheet tokens even when its build scripts are linked.
import assert from 'node:assert/strict';
import { symlinkSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { it } from 'node:test';
import { ROOT } from '../../../scripts/build/places.mjs';
import { copySourceFolder } from '../../lib/roots.mjs';
import { makeTree, removeTrees } from '../checks/tree.mjs';

it('a copied system renderer reads its local mapped tokens and the linked family tokens', async t => {
  const app = 'src/apps/system';
  const logical = app + '/system.tokens.json';
  const physical = app + '/renamed.tokens.json';
  const root = makeTree({
    [physical]: { items: [{ selector: ':root', tokens: [{ name: '--fixture-length', $value: '32px' }] }] },
    'scripts/repository/source-locations.json': { schemaVersion: 1, moved: { [logical]: physical } },
  });
  t.after(removeTrees);
  copySourceFolder(join(app, 'build'), join(root, app, 'build'));
  symlinkSync(join(ROOT, 'scripts/build'), join(root, 'scripts/build'), 'dir');
  symlinkSync(join(ROOT, 'scripts/repository/source-files.mjs'), join(root, 'scripts/repository/source-files.mjs'));
  const { readTokenPixels: px } = await import(pathToFileURL(join(root, app, 'build/tokens.mjs')).href);
  assert.equal(px('--fixture-length'), 32);
  assert.equal(px('--s-1'), 4);
});
