// Keep the repository-only references out of the assembled product build.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = fileURLToPath(new URL('../../../', import.meta.url));

test('DS.07 the assembled public build holds neither design system page nor a reference to it', () => {
  assert.ok(readdirSync(join(root, 'docs/family')).includes('ui-design-system.html'));
  assert.ok(readdirSync(join(root, 'docs/cloudsoup')).includes('ui-design-system.html'));
  const files = readdirSync(join(root, 'dist'), { recursive: true });
  assert.ok(files.includes('cloudsoup/index.html'), 'build the public products first');
  for (const file of files) {
    assert.doesNotMatch(file, /ui-design-system/);
    if (/\.(?:html|js|css)$/.test(file)) assert.doesNotMatch(readFileSync(join(root, 'dist', file), 'utf8'), /ui-design-system/, file);
  }
  const weight = spawnSync(process.execPath, ['scripts/check/weight.mjs'], { cwd: root, encoding: 'utf8' });
  assert.equal(weight.status, 0, weight.stdout + weight.stderr);
  assert.match(weight.stdout, /built pages read, \d+ held pages read, \d+ held loader parts read, 0 findings/);
});

test('DT.08 all five design system references exist only in the repository', () => {
  const sites = ['family', 'cloudsoup', 'cloudballoon', 'cloudforest', 'cloudsunset'];
  for (const site of sites) assert.ok(readdirSync(join(root, 'docs', site)).includes('ui-design-system.html'), site);
  const distributions = ['dist', ...sites.slice(1).map(site => `src/apps/${site}/dist`), 'src/apps/system/dist'];
  for (const folder of distributions) {
    for (const file of readdirSync(join(root, folder), { recursive: true })) {
      assert.doesNotMatch(file, /ui-design-system/);
      if (/\.html$/.test(file)) {
        assert.doesNotMatch(readFileSync(join(root, folder, file), 'utf8'), /\bhref="[^"]*ui-design-system\.html/, file);
      }
    }
  }
});
