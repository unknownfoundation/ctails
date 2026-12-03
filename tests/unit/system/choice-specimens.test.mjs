// Render the two choice specimens with their own captions and marks.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { page } from '../../../src/apps/system/components/sheet/page/page.mjs';
import { parse, textOf, walk } from '../../../scripts/check/html.mjs';

const hasClass = (node, name) => node.attributes?.class?.split(/\s+/).includes(name);

describe('System choice specimens', () => {
  const nodes = [...walk(parse(page()))];
  const specimen = product => [...walk(nodes.find(node => node.attributes?.id === product + '-p-choice'))];

  it('R055 Balloon captions and judged choice faces show no verdict marks', () => {
    const balloon = specimen('cloudballoon');
    assert.ok(balloon.some(node => hasClass(node, 'choice') && node.attributes['data-state'] === 'wrong'));
    assert.doesNotMatch(textOf(balloon[0]), /Your pick|Answer ✓|"Answer" and a stripe/);
    assert.ok(!balloon.some(node => hasClass(node, 'svc-icon')));
    assert.deepEqual([...new Set(balloon.filter(node => hasClass(node, 'choice-note')).map(textOf))], ['1 of 2', '2 of 2']);
  });

  it('R055 Forest keeps its verdict labels on the corresponding choice faces', () => {
    const forest = specimen('cloudforest');
    assert.ok(forest.some(node => hasClass(node, 'svc-icon')));
    assert.ok(forest.filter(node => hasClass(node, 'choice-note')).some(node => textOf(node).includes('Your pick')));
    assert.ok(forest.filter(node => hasClass(node, 'choice-note')).some(node => textOf(node).includes('Answer')));
  });
});

