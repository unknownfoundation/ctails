// Forest’s area toggle shows its name and keeps its counts in attributes.
import { after, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { makeTree, removeTrees, runCheck } from './tree.mjs';

const area = 'storage';
const page = 'src/apps/cloudforest/dist/cloudforest/index.html';
function checkToggle(label, cards = '2', answered = '0') {
  return runCheck('areas', makeTree({
    'src/apps/cloudsoup/data/index.json': { areas: [area] },
    'src/apps/cloudsoup/data/areas/storage.json': { name: { text: 'Storage' } },
    'src/apps/cloudsoup/data/cards/storage.json': [{}],
    'src/apps/cloudballoon/data/catalogue.json': { areas: [area] },
    'src/apps/cloudballoon/data/areas/storage.json': { id: area, name: 'Storage' },
    'src/apps/cloudforest/data/deck/cards.json': [{ area }, { area }],
    [page]: `<button data-area="${area}" data-cards="${cards}" data-answered="${answered}"><span>${label}</span></button>`,
  }));
}

describe('Forest area toggles', () => {
  after(removeTrees);

  const areas = { storage: 'Storage', compute: 'Compute' };
  const check = labels => runCheck('all', makeTree({
    'src/apps/cloudsoup/data/index.json': { areas: Object.keys(areas) },
    'src/apps/cloudballoon/data/catalogue.json': { areas: Object.keys(areas) },
    'src/apps/cloudforest/data/deck/cards.json': Object.keys(areas).map(area => ({ area })),
    ...Object.fromEntries(Object.entries(areas).flatMap(([area, name]) => [
      [`src/apps/cloudsoup/data/areas/${area}.json`, { name: { text: name } }],
      [`src/apps/cloudsoup/data/cards/${area}.json`, [{}]],
      [`src/apps/cloudballoon/data/areas/${area}.json`, { id: area, name }],
    ])),
    [page]: Object.keys(areas).map((area, index) =>
      `<button data-area="${area}" data-cards="1" data-answered="0">${labels[index]}</button>`).join('\n'),
  }), ['--check=areas']);

  it('N133 reports both transposed area names even when the card counts match', () => {
    const planted = check(['Compute', 'Storage']);
    assert.equal(planted.code, 1);
    assert.deepEqual(planted.lines.filter(line => line.startsWith('areas: cloudforest:')), [
      'areas: cloudforest: compute toggle reads "Storage", expected "Compute"',
      'areas: cloudforest: storage toggle reads "Compute", expected "Storage"',
    ]);
  });

  it('N133 accepts area labels that match both toggle IDs', () => {
    const lawful = check(['Storage', 'Compute']);
    assert.equal(lawful.code, 0, lawful.lines.join('\n'));
    assert.ok(lawful.lines.includes('areas: 2 areas read, 2 forest areas read, 2 quizzes read, 2 toggles read, 0 findings'));
  });

  it('accepts the Soup name and reads the initial counts from attributes', () => {
    const result = checkToggle(' Storage  ');
    assert.equal(result.code, 0, result.lines.join('\n'));
    assert.match(result.last, /1 toggle[s]? read, 0 findings$/);
  });

  it('rejects a visible badge or a different area name', () => {
    for (const name of ['Storage <span class="n">2 cards</span>', 'Compute']) {
      const result = checkToggle(name);
      assert.equal(result.code, 1, result.lines.join('\n'));
      assert.ok(result.lines.some(line => line.includes('storage toggle reads')), result.lines.join('\n'));
    }
  });

  it('rejects a card count or initial answer count that disagrees with the deck', () => {
    for (const [cards, answered] of [['1', '0'], ['2', '1']]) {
      const result = checkToggle('Storage', cards, answered);
      assert.equal(result.code, 1, result.lines.join('\n'));
      assert.ok(result.lines.some(line => line.includes('should count 2 cards and 0 answered')), result.lines.join('\n'));
    }
  });
});
