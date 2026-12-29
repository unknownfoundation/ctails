// A registered position must open in the state its address promises.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTextOrder } from "../../../../../scripts/shared/repository/calculate-text-order.mjs";
import {
	forest,
	ruleBook,
} from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	ladderGame as ladder,
	lastCardGame,
} from "../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { CHECKPOINT_INTERVAL_MS } from "../../../../../src/cloudforest/config/checkpoint.mjs";
import { collectGame as collect } from "../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { buildTableEngine as tableEngine } from "../../../../../src/cloudforest/features/table/engine/table.mjs";
import { buildSeededRandom } from "../../../../../src/shared/adapters/build-seeded-random.mjs";
import { buildReviewTable as frozenTable } from "../../../../fixtures/cloudforest/review-table-fixture.mjs";

readPageInputs();

describe("Review addresses for the cycle", () => {
	for (const [state, predicate] of [
		["must-draw", (t) => t.phase === "owing" && t.askedThisTurn],
		[
			"king-debt",
			(t) =>
				t.phase === "owing" &&
				!t.askedThisTurn &&
				t.owed[t.turnSeat][0].reason === "king",
		],
		["no-deck", (t) => !t.zones.deck.length && t.phase === "choose"],
		["deck-shuffled", (t) => t.rebuilds === 1 && t.zones.deck.length > 0],
		[
			"last-deck",
			(t) => t.zones.deck.length && t.rules.game.deckCount - t.rebuilds === 1,
		],
		["last-round", (t) => t.finishingRound?.toPlay[0] === t.turnSeat],
	])
		for (const game of ["last-card", "ladder", "collect"]) {
			if (
				(game !== "last-card" && state === "king-debt") ||
				(game === "ladder" && state === "must-draw") ||
				(game === "collect" && state === "no-deck")
			)
				continue;
			it(`${game} ${state} opens a playable engine position`, () => {
				const table = frozenTable(game, new URLSearchParams({ game, state }));
				assert.ok(!table.endReason && predicate(table));
				const module = [lastCardGame, ladder, collect].find(
					(rule) => rule.id === game,
				);
				const engine = tableEngine({
					checkpointIntervalMs: CHECKPOINT_INTERVAL_MS,
					game: module,
					rule: ruleBook.games[game],
					shared: ruleBook.shared,
					seeded: buildSeededRandom,
					cards: forest.cards.filter((c) => table.areas.includes(c.area)),
					areaOrder: forest.parts.map((p) => p.id),
					fingerprint: forest.fingerprint,
				});
				assert.ok(
					engine.isCheckpointValid(table),
					"addressed save must pass the page-entry validator",
				);
				const handCards = table.seats.flatMap(
					({ id }) => table.zones[`hand:${id}`],
				);
				assert.deepEqual(
					Object.keys(table.cardQuestions).sort(calculateTextOrder),
					table.collect ? [] : handCards.sort(),
				);
				for (const question of Object.values(table.cardQuestions))
					assert.ok(table.ledger.questions[question]);
			});
		}
});
