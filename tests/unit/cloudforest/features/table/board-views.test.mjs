// The registered deferred capability carries only the deferred games.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTextOrder } from "../../../../../scripts/shared/repository/calculate-text-order.mjs";
import { ladderGame as ladder } from "../../../../../src/cloudforest/build/review-states/deferred-games.mjs";
import { buildDeferredGames } from "../../../../../src/cloudforest/deferred-table.mjs";
import { collectGame as collect } from "../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import { findLadderWeight } from "../../../../../src/cloudforest/features/table/engine/games/game-ladder.mjs";
import { game } from "../../../../fixtures/cloudforest/sheet-table.mjs";

it("supplies the deferred game's real identities from the sole factory", () => {
	const deferred = buildDeferredGames();
	assert.deepEqual(
		[deferred["last-card"].id, deferred.ladder.id, deferred.flash.id],
		["last-card", "ladder", "flash"],
	);
	assert.equal(deferred.collect, undefined);
});

// Continue computes the same card-moving steps after the verdict has changed the rung or follow.

describe("Verdict and Continue", () => {
	const rule = collect;
	const kind = "number";
	for (const [hook, outcome] of [
		["hit", "right"],
		["miss", "wrong"],
	]) {
		it(
			rule.id +
				" " +
				kind +
				" " +
				hook +
				" keeps the same Continue steps after its verdict",
			() => {
				let match, play;
				const createKeepsSameContinueStepsVerdictCase = () => (a) =>
					match.table.cardPlaces[a.id].kind === kind;
				for (let seed = 0; seed < 64 && !play; seed++) {
					match = game({
						id: rule.id,
						seats: 3,
						length: 5,
						records: undefined,
						seed,
					});
					play = match
						.actions("play")
						.find(createKeepsSameContinueStepsVerdictCase());
				}
				assert.ok(play);
				match.press(play);
				const t = match.table,
					id = t.question.placeId,
					seat = t.turnSeat;
				const continueSteps = (position) =>
					rule[hook](position, id, seat).filter(
						(step) => !["follow", "rung"].includes(step.kind),
					);
				const before = continueSteps(t);
				match.answer(outcome);
				assert.deepEqual(continueSteps(match.table), before);
			},
		);
	}
});

it("Ladder accepts every suit and gives a rank the same verdict weight in each", () => {
	const { table } = game({ id: "ladder", seats: 2, length: 5 });
	for (const [rank, weight] of [
		["2", 1],
		["J", 2],
		["A", 3],
	]) {
		const faces = Object.values(table.cardPlaces).filter(
			(face) => face.rank === rank,
		);
		assert.deepEqual(
			faces.map((face) => face.suit).sort(),
			table.rules.shared.deck.playSuits.toSorted(calculateTextOrder),
		);
		for (const face of faces) {
			assert.equal(ladder.fits(table, face.id), true);
			assert.equal(findLadderWeight(face, table.rules.game), weight);
		}
	}
});
