// The staged ceremony is available through the System sheet only in a review build.
import { resolveSourceUrl } from '../../lib/roots.mjs';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { it } from 'node:test';
import { parse, walk } from '../../../scripts/check/html.mjs';

it('RR.01 the System ceremony links to the Forest review only in a review build', () => {
  const module = resolveSourceUrl('src/apps/system/components/set/game-end/game-end.mjs');
  for (const [review, expected] of [[false, []], [true, ['../cloudforest/index.html?screen=end&ceremony=1']]]) {
    const env = { ...process.env };
    delete env.SITE_REVIEW_ADDRESSES;
    if (review) env.SITE_REVIEW_ADDRESSES = '1';
    const result = spawnSync(process.execPath, ['--input-type=module', '--eval',
      `import { renderGameEnd as gameEnd } from ${JSON.stringify(module.href)}; console.log(gameEnd());`], { encoding: 'utf8', env });
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual([...walk(parse(result.stdout))].filter(node => node.name === 'a')
      .map(node => node.attributes.href), expected);
  }
});
