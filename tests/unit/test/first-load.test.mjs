// URL resolution is independent of whether a first-load measurement includes fonts.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { after, it } from 'node:test';
import { firstLoad } from '../../../scripts/lib/first-load.mjs';
import { makeTree, removeTrees } from '../checks/tree.mjs';

after(removeTrees);

for (const includeFonts of [true, false]) {
  it(`resolves the same encoded image with fonts ${includeFonts ? 'included' : 'excluded'}`, () => {
    const html = '<img src="cloud%20picture.svg"><img src="plain.svg">';
    const root = makeTree({ 'index.html': html, 'cloud picture.svg': 'picture', 'plain.svg': 'plain' });
    const page = join(root, 'index.html');
    const result = firstLoad(page, { dist: root, includeFonts });
    assert.equal(result.sizes.get(join(root, 'plain.svg')), 5);
    assert.deepEqual(result.missing, []);
    assert.equal(result.sizes.get(join(root, 'cloud picture.svg')), 7);
    assert.equal(result.bytes, Buffer.byteLength(html) + 12);
  });
}
