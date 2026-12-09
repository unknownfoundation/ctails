// A five-service deal keeps the reported exchanges and question order reproducible.
import assert from 'node:assert/strict';
import {collectGame as collect} from '../../../src/cloudforest/engine/games/game-collect.mjs';
import {createTableEngine as tableEngine} from '../../../src/cloudforest/engine/table.mjs';
import { createSeededRandom as seeded } from '../../../src/shared/adapters/random.mjs';

const COLLECT = Object.freeze({
  id: 'collect', deckRebuildLimit:2,deckChoices:[1,2,3], enabled: true, seats: [2, 3, 4], ways: ['pick', 'aloud'],
  handSize: 6, fixedListEntries: 5, targetKitByType: {simple: 3, middle: 1, hard: 1},
  entryCopies: 2, spareCardsPerSeat: 5, jokerCount: 4,
  answerBandsByType: {simple: ['low', 'middle'], middle: ['court'], hard: ['ace']}
});
const DECK = Object.freeze({
  playSuits: ['cone', 'leaf', 'acorn', 'mushroom'],
  rankKinds: {
    number: ['2', '3', '4', '5', '6', '7', '8', '9', '10'],
    jack: ['J'], queen: ['Q'], king: ['K'], ace: ['A'], joker: ['joker']
  },
  difficultyByKind: {number: 'simple', jack: 'middle', queen: 'middle', king: 'middle', ace: 'hard', joker: 'hard'},
  jokerPictureIds: ['moth', 'firefly', 'ladybird', 'crow'],
  numberPrintBands: {low: ['2', '3', '4', '5', '6', '7'], middle: ['8', '9', '10']}
});
const AREA = 'fixture';
export const ANSWER_SECONDS = 60;
const SEED = 0;
export const QUESTIONS = Object.freeze(['cedar', 'fir', 'oak', 'pine', 'spruce'].map(service => ({
  id: service, area: AREA, service, band: 'low', hasServiceIcon: true,
  rests_on: [service + '/fact'], right: ['correct'], wrong: ['first-wrong', 'second-wrong']
})));

export function startCollect({seed = SEED, seatCount = 2, way = 'pick', cards = QUESTIONS, now = 0} = {}) {
  const seats = Array.from({length: seatCount}, (_, index) => ({
    id: 'seat-' + (index + 1), slots: [index], animals: ['animal-' + (index + 1)]
  }));
  const engine = tableEngine({cards, areaOrder: [AREA], game: collect, rule: COLLECT, seeded,
    fingerprint: 'collect-hunt-fixture',
    shared: {
      deck: DECK, wrongChoiceCount: 2, starterAdvance: 1, firstPlace: 1,
      timer: {choices: [60, 120, 180], signals: [30], lastTicks: [10, 9, 8, 7, 6, 5, 4, 3, 2, 1]}
    }
  });
  const result = engine.start({game: 'collect', areas: [AREA], seats, way, answerSeconds: ANSWER_SECONDS},
    {seed, tableId: 'collect-hunt', now});
  assert.ok(result.table, 'the fixture must open a Collect table');
  return {engine, ...result};
}

export function press(engine, table, type, {now = table.runningSince ?? 0, ...fields} = {}) {
  const action = engine.legalActions(table).find(candidate =>
    candidate.type === type && Object.entries(fields).every(([key, value]) => candidate[key] === value));
  assert.ok(action, 'the table must offer ' + JSON.stringify({type, ...fields}));
  return engine.step(table, {...action, tableId: table.tableId, revision: table.revision, now}).table;
}
