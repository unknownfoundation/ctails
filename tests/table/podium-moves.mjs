// Plan a winning review deal so the keyboard sweep spends each press on a legal move.
import assert from 'node:assert/strict';
import { forest, ruleBook } from '../../src/apps/cloudforest/build/page-data.mjs';
import { frozenTable } from '../../src/apps/cloudforest/build/table-reviews.mjs';
import { collectReviewPosition } from '../../src/apps/cloudforest/components/table/game-collect/review.mjs';
import { collect } from '../../src/apps/cloudforest/lib/game-collect.mjs';
import { lastCardGame } from '../../src/apps/cloudforest/lib/game-last-card.mjs';
import { tableEngine } from '../../src/apps/cloudforest/lib/table.mjs';
import { seeded } from '../../src/family/lib/random.mjs';

const LAST_CARD_ORDER = ['queen', 'number', 'ace', 'jack', 'joker', 'king'];
const MOVE_LIMIT = 1000;
const GAMES = new Map([
  ['last-card', [lastCardGame, params => frozenTable('last-card', params)]],
  ['collect', [collect, collectReviewPosition]],
]);
const QUESTIONS = new Map(forest.cards.map(card => [card.id, card]));

function plannedMove(table, legal) {
  const moves = type => legal.filter(action => action.type === type);
  const piece = id => table.cardPlaces[id];
  const hand = table.zones['hand:' + table.turnSeat];
  const target = table.collect?.aims[table.turnSeat][0];
  const wanted = id => piece(id)?.service === target || piece(id)?.kind === 'joker';
  const bandOrder = action => LAST_CARD_ORDER.indexOf(piece(action.id).kind);
  const right = QUESTIONS.get(table.question?.id)?.right;
  return moves('next')[0] ?? moves('confirm')[0] ?? moves('show')[0] ??
    moves('mark').find(move => move.outcome === 'right') ??
    moves('pick').find(move => right.includes(move.choice) && !table.question.picks.includes(move.choice)) ??
    moves('play').toSorted((left, right) => bandOrder(left) - bandOrder(right))[0] ?? moves('remove')[0] ??
    moves('nameSuit').find(move => hand.some(id => piece(id).suit === move.suit)) ?? moves('nameSuit')[0] ??
    moves('take').find(move => move.id && wanted(move.id)) ?? moves('take').find(move => move.source === 'deck') ?? moves('take')[0] ??
    moves('draw')[0] ??
    moves('pay').find(move => !wanted(move.id)) ?? moves('pay')[0];
}

export function podiumMoves(gameId, query) {
  const [game, open] = GAMES.get(gameId);
  let table = open(new URLSearchParams(query));
  const engine = tableEngine({ game, rule: ruleBook.games[gameId], shared: ruleBook.shared, seeded,
    cards: forest.cards, areaOrder: forest.parts.map(part => part.id), fingerprint: forest.fingerprint });
  const sequence = [];
  for (let now = 1; now <= MOVE_LIMIT && !table.report; now++) {
    const action = plannedMove(table, engine.legalActions(table));
    assert.ok(action, gameId + ' has a planned move in ' + table.phase);
    const next = engine.step(table, { ...action, tableId: table.tableId, revision: table.revision, now });
    assert.ok(next.table.revision > table.revision, gameId + ' advances on ' + action.type);
    sequence.push(action);
    table = next.table;
  }
  assert.ok(table.report, gameId + ' review deal reaches its podium');
  return sequence;
}
