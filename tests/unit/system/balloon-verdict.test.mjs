// The System specimen follows the quiz’s verdict heading, rows and signs.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { page } from '../../../src/apps/system/components/sheet/page/page.mjs';
import { parse, textOf, walk } from '../../../scripts/check/html.mjs';

const hasClass = (node, name) => node.attributes?.class?.split(/\s+/).includes(name);

describe('Cloud Balloon verdict specimen', () => {
  it('says the verdict in its headings and draws each sign on its judged choice', () => {
    const specimen = [...walk(parse(page()))].find(node => node.attributes?.id === 'cloudballoon-p-verdict');
    const nodes = [...walk(specimen)];
    assert.deepEqual(nodes.filter(node => hasClass(node, 'verdict-say')).map(textOf), ['Not this one', 'Right']);
    assert.deepEqual(nodes.filter(node => hasClass(node, 'choice')).map(node => node.attributes['data-state']),
      ['answer', 'wrong', 'right']);
    assert.equal(nodes.filter(node => hasClass(node, 'choice-sign')).length, 3);
    assert.ok(!nodes.some(node => hasClass(node, 'stamp')));
  });
});
