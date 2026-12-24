// A verdict can promise a move only when the actor can still make it.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	resolvePendingCardEffect,
	resolveQuestionCardEffect,
} from "../../../../../../../src/cloudforest/features/table/engine/games/last-card-effect.mjs";

const rule = Object.freeze({
	wrongDrawCount: 1,
	jackSkipCount: 1,
	queenExtraCount: 1,
	kingDrawCount: 2,
});

it("uses the question actor's remaining hand to decide whether a queen grants a choice", () => {
	const position = {
		question: { placeId: "queen", seats: ["left"] },
		cardPlaces: { queen: { kind: "queen" } },
		zones: { "hand:left": ["one"], "hand:right": [] },
		rules: { game: rule },
	};
	assert.deepEqual(resolveQuestionCardEffect(position, "right"), {
		kind: "queen",
		count: 1,
	});
});

describe("The pending Last Card effect", () => {
	for (const [kind, outcome, remaining, handEffect, expected] of [
		["number", "right", 1, 0, null],
		["jack", "right", 1, 0, { kind: "jack", count: 1 }],
		["queen", "right", 0, 0, null],
		["queen", "right", 1, 0, { kind: "queen", count: 1 }],
		["king", "right", 0, 0, { kind: "king", count: 2 }],
		["ace", "right", 1, 0, { kind: "ace" }],
		["joker", "right", 0, 0, null],
		["joker", "right", 1, 0, { kind: "joker" }],
		["joker", null, 0, 0, null],
		["joker", null, 1, 0, { kind: "joker" }],
		["king", "wrong", 1, 1, { kind: "penalty", count: 2 }],
		["queen", "late", 0, 0, { kind: "penalty", count: 1 }],
	]) {
		it(
			"AF.02 " +
				kind +
				" with " +
				outcome +
				", " +
				remaining +
				" remaining and " +
				handEffect +
				" drawn",
			() => {
				const input = Object.freeze({
					kind,
					outcome,
					remaining,
					handEffect,
					rule,
				});
				assert.deepEqual(resolvePendingCardEffect(input), expected);
				assert.deepEqual(resolvePendingCardEffect(input), expected);
			},
		);
	}
});
