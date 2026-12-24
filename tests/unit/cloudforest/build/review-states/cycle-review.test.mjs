// A registered position must open in the state its address promises.
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildReviewTable as frozenTable } from "../../../../../src/cloudforest/build/review-states/table-reviews.mjs";

import { buildTableEngine as tableEngine } from "../../../../../src/cloudforest/features/table/engine/table.mjs";
import { collectGame as collect } from "../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { ladderGame as ladder } from "../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import { lastCardGame } from "../../../../../src/cloudforest/build/review-states/deferred-rules.mjs";
import {
	forest,
	ruleBook,
} from "../../../../../src/cloudforest/build/content/page-data.mjs";
import { buildSeededRandom } from "../../../../../src/shared/adapters/build-seeded-random.mjs";
import { compareAsText } from "../../../../support/compare-as-text.mjs";

startPageInputs();

describe("Review addresses for the cycle", () => {
	for (const [state, predicate] of [
		["must-take", (t) => t.phase === "owing" && t.askedThisTurn],
		[
			"king-take",
			(t) =>
				t.phase === "owing" &&
				!t.askedThisTurn &&
				t.owed[t.turnSeat][0].reason === "king",
		],
		["no-deck", (t) => !t.zones.deck.length && t.phase === "choose"],
		["shuffle", (t) => t.rebuilds === 1 && t.zones.deck.length > 0],
		[
			"last-deck",
			(t) =>
				t.zones.deck.length && t.rules.game.deckRebuildLimit - t.rebuilds === 1,
		],
		["round-finishing", (t) => t.finishingRound?.toPlay[0] === t.turnSeat],
	])
		for (const game of ["last-card", "ladder", "collect"]) {
			if (
				(game !== "last-card" && state === "king-take") ||
				(game === "ladder" && state === "must-take") ||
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
					Object.keys(table.cardQuestions).sort(compareAsText),
					table.collect ? [] : handCards.sort(),
				);
				for (const question of Object.values(table.cardQuestions))
					assert.ok(table.ledger.questions[question]);
			});
		}
});
