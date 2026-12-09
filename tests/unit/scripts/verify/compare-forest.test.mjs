// Assert the public comparison contract, including what a matching partition proves.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { compareForest } from '../../../../scripts/verify/compare-forest.mjs';

import { openForestTree } from '../../../../scripts/verify/forest/forest-tree.mjs';

const script = fileURLToPath(new URL('../../../../scripts/verify/compare-forest.mjs', import.meta.url));
const root = process.env.FOREST_COMPARISON_TEST_TREE ?? fileURLToPath(new URL('../../../../', import.meta.url));

test('the first four cells span the catalogue and complete live restores under both seeds', async () => {
  const receipt = await compareForest({ base: root, candidate: root, partition: '0', size: '4' });
  assert.equal(receipt.status, 'equal', JSON.stringify(receipt.failure ?? receipt.reason));
  assert.equal(receipt.partition.wholePopulation, false);
  assert.deepEqual(receipt.rows.map(row => row.cell.game), ['last-card', 'ladder', 'collect', 'flash']);
  assert.deepEqual(receipt.rows.map(row => row.index), [0, 1, 2, 3]);
  assert.equal(receipt.games, 8);
  assert.ok(!receipt.rows[1].neverReached.includes('phase/owing'));
  assert.ok(!receipt.rows[2].neverReached.includes('event/played'));
  assert.equal(receipt.population.lawful + receipt.population.refused, receipt.population.count);
  assert.ok(receipt.population.refused > 0);
  for (const row of receipt.rows) {
    assert.deepEqual(row.seeds.map(trial => [trial.seed, trial.status]), [[17, 'equal'], [93, 'equal']]);
    for (const transition of ['action/start', 'action/restore', 'action/resume', 'event/ended']) {
      assert.ok(row.reached.includes(transition), transition);
    }
    assert.ok(row.neverReached.includes('verdict/late'));
  }
  const { selections } = receipt.population.areaSubsets;
  assert.equal(selections.filter(row => row.reasons.includes('seeded subset')).length, 32);
  assert.equal(selections.filter(row => row.areas.length === 1).length, 16);
  assert.equal(selections.filter(row => row.areas.length === 15).length, 16);
  assert.equal(selections.filter(row => row.areas.length === 16).length, 1);
  assert.equal(new Set(selections.map(row => JSON.stringify(row.areas))).size, selections.length);
});

test('partition numbers select a disjoint interval of exactly the requested size', async () => {
  const receipt = await compareForest({ base: root, candidate: root, partition: '1', size: '1' });
  assert.equal(receipt.status, 'equal');
  assert.deepEqual(receipt.rows.map(row => row.index), [1]);
  assert.equal(receipt.partition.start, 1);
  assert.equal(receipt.partition.endExclusive, 2);
});

test('a tree missing its source map reader produces an incomplete CLI receipt', () => {
  const missing = fileURLToPath(new URL('.', import.meta.url));
  const run = spawnSync(process.execPath, [script, '--base=' + root, '--candidate=' + missing], { encoding: 'utf8' });
  assert.equal(run.status, 2);
  const receipt = JSON.parse(run.stdout);
  assert.equal(receipt.status, 'incomplete');
  assert.match(receipt.reason, /source-files\.mjs/);
  assert.equal(receipt.games, 0);
});

test('the CLI rejects repeated options with exit three and a JSON reason', () => {
  const run = spawnSync(process.execPath, [script, '--size=4', '--size=1'], { encoding: 'utf8' });
  assert.equal(run.status, 3);
  assert.deepEqual(JSON.parse(run.stdout), { status: 'invalid-input', reason: 'repeated comparison option' });
});

test('a partition starting after the population collects no cells', async () => {
  const result = await compareForest({ base: root, candidate: root, partition: '999999999', size: '1' });
  assert.equal(result.status, 'invalid-input');
  assert.match(result.reason, /beyond the declared population/);
  assert.deepEqual(result.rows, []);
});


test('the planned games cover the full rule cross, every feasible pair and every refused setup exactly once', async () => {
  const tree = await openForestTree(root);
  const { population, status } = await compareForest({ base: root, candidate: root, partition: '0', size: '1' });
  assert.equal(status, 'equal');
  const ruleFields = ['game', 'seats', 'setting', 'way', 'decks', 'timer'];
  const contextFields = ['accuracy', 'strategy', 'fraction', 'timeout', 'captionShown', 'handSizeTrial', 'areaIndex'];
  const fields = [...ruleFields, ...contextFields];
  const pairKey = (field, value, other, second) => JSON.stringify([[field, value], [other, second]].sort(([a], [b]) => a.localeCompare(b)));
  const primaryKey = row => JSON.stringify(ruleFields.map(field => row[field]));
  const required = new Set(), primary = new Set(), refusals = new Set();
  const universe = Object.fromEntries(fields.map(field => [field, new Set()]));
  const areaSelections = population.areaSubsets.selections;
  const actual = new Set();
  const keyOfPair = new Map();
  function recordPairs(domains, pairs) {
    for (let j = ruleFields.length; j < fields.length; j++) for (let i = 0; i < j; i++) {
      const field = fields[i], other = fields[j];
      for (const value of domains[field]) for (const second of domains[other]) {
        const cacheKey = [field, value, other, second].join('|');
        if (!keyOfPair.has(cacheKey)) keyOfPair.set(cacheKey, pairKey(field, value, other, second));
        pairs.add(keyOfPair.get(cacheKey));
      }
    }
  }
  for (const rule of Object.values(tree.book.games).filter(rule => rule.enabled)) {
    const settings = rule.heights ?? rule.listKits?.map(kit => kit.services) ??
      (rule.id === 'last-card' ? [...new Set([rule.handSize, ...tree.settings.handSizeTrials.lastCard])] : ['default']);
    for (const seats of rule.seats) for (const setting of settings) {
      const allowed = [], denied = [];
      for (const [areaIndex, selection] of areaSelections.entries()) {
        const offer = tree.selectedOffer({ rule, cards: tree.deck.cards, seats, areas: selection.areas,
          ...(rule.listKits && { services: setting }) });
        (offer.reasons.length ? denied : allowed).push(areaIndex);
      }
      const decks = rule.deckChoices ?? [null], timers = tree.book.shared.timer.choices;
      for (const way of rule.ways) for (const count of decks) for (const timer of timers) {
        const key = primaryKey({ game: rule.id, seats, setting: String(setting), way, decks: count, timer });
        if (allowed.length) primary.add(key);
        for (const index of denied) refusals.add(key + '/' + index);
      }
      const domains = { game: [rule.id], seats: [seats], setting: [rule.id + '/' + setting], way: rule.ways,
        decks, timer: timers, accuracy: [...Object.keys(tree.settings.accuracy),
          ...tree.settings.mixedAccuracyBySeats['forSeats' + seats].map((_, index) => 'mixed-' + index)],
        strategy: ['strategic', 'neutral'], fraction: tree.settings.answerTimeFractions, timeout: ['none', 'periodic', 'all'],
        captionShown: rule.captionShown === undefined ? [null] : [true, false],
        handSizeTrial: [rule.id === 'last-card' ? setting : null], areaIndex: allowed };
      for (const field of fields) for (const value of domains[field]) universe[field].add(value);
      if (allowed.length) recordPairs(domains, required);
    }
  }
  const seenPrimary = new Set(), seenRefusals = [];
  for (const row of population.rows) {
    if (row.purpose === 'refusal') { seenRefusals.push(primaryKey(row) + '/' + row.areaIndex); continue; }
    seenPrimary.add(primaryKey(row));
    assert.ok(!refusals.has(primaryKey(row) + '/' + row.areaIndex));
    const values = { ...row, setting: row.game + '/' + row.setting };
    recordPairs(Object.fromEntries(fields.map(field => [field, [values[field]]])), actual);
  }
  assert.deepEqual(seenPrimary, primary);
  assert.deepEqual(seenRefusals.sort(), [...refusals].sort());
  assert.ok(required.size > 0);
  assert.deepEqual(actual, required);
  assert.equal(population.coverage.requiredPairs, required.size);
  const possibleOrImpossible = new Set();
  recordPairs(universe, possibleOrImpossible);
  for (const key of required) possibleOrImpossible.delete(key);
  const listed = population.coverage.impossible.map(({ left, right, reason }) => {
    assert.ok(reason.length > 0);
    return pairKey(left.field, left.value, right.field, right.value);
  });
  assert.deepEqual(listed.sort(), [...possibleOrImpossible].sort());
});
