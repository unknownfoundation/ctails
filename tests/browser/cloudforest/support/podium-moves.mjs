// Plan a winning review deal so the keyboard sweep spends each press on a legal move.

import assert from "node:assert/strict";
import {
	forest,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";
import { buildCollectReviewPosition } from "../../../../src/cloudforest/build/review-states/collect-review.mjs";
import { lastCardGame } from "../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../../src/cloudforest/config/checkpoint.mjs";
import { collectGame as collect } from "../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableEngine as tableEngine } from "../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../../src/shared/adapters/build-seeded-random.mjs";
import { buildReviewTable as frozenTable } from "../../../fixtures/cloudforest/review-table-fixture.mjs";

readPageInputs();

const LAST_CARD_ORDER = ["queen", "number", "ace", "jack", "joker", "king"];

const MOVE_LIMIT = 1000;

const GAMES = new Map([
	["last-card", [lastCardGame, (params) => frozenTable("last-card", params)]],
	["collect", [collect, buildCollectReviewPosition]],
]);

const questions = new Map(forest.cards.map((card) => [card.id, card]));

const plannedMove = (table, legal) => {
	const moves = (type) => legal.filter((action) => action.type === type);
	const piece = (id) => table.cardPlaces[id];
	const hand = table.zones[`hand:${table.turnSeat}`];
	const list = table.collect?.aims[table.turnSeat] ?? [];
	// Collect plays a card its list does not need; a joker fills any entry, so it is kept too
	const spare = (move) =>
		!list.includes(piece(move.id).service) && piece(move.id).kind !== "joker";
	const bandOrder = (action) => LAST_CARD_ORDER.indexOf(piece(action.id).kind);
	const right = questions.get(table.question?.id)?.right;
	return (
		moves("next")[0] ??
		moves("confirm")[0] ??
		moves("show")[0] ??
		moves("mark").find((move) => move.outcome === "right") ??
		moves("pick").find(
			(move) =>
				right.includes(move.choice) &&
				!table.question.picks.includes(move.choice),
		) ??
		(table.collect ? moves("play").find(spare) : undefined) ??
		moves("play").toSorted(
			(left, rightBand) => bandOrder(left) - bandOrder(rightBand),
		)[0] ??
		moves("remove")[0] ??
		moves("nameSuit").find((move) =>
			hand.some((id) => piece(id).suit === move.suit),
		) ??
		moves("nameSuit")[0] ??
		moves("draw")[0]
	);
};

export const podiumMoves = (gameId, query) => {
	const [game, open] = GAMES.get(gameId);
	let table = open(new URLSearchParams(query));
	const engine = tableEngine({
		checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
		game,
		rule: ruleBook.games[gameId],
		shared: ruleBook.shared,
		seeded: buildSeededRandom,
		cards: forest.cards,
		areaOrder: forest.parts.map((part) => part.id),
		fingerprint: forest.fingerprint,
	});
	const sequence = [];
	for (let now = 1; now <= MOVE_LIMIT && !table.report; now++) {
		const action = plannedMove(table, engine.listLegalActions(table));
		assert.ok(action, `${gameId} has a planned move in ${table.phase}`);
		const next = engine.applyTableAction(table, {
			...action,
			tableId: table.tableId,
			revision: table.revision,
			now,
		});
		assert.ok(
			next.table.revision > table.revision,
			`${gameId} advances on ${action.type}`,
		);
		sequence.push(action);
		table = next.table;
	}
	assert.ok(table.report, `${gameId} review deal reaches its podium`);
	return sequence;
};
