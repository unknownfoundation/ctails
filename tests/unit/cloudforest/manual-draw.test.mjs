// Both hand games expose a deck action on a turn whose hand offers no play.
import assert from "node:assert/strict";
import { it } from "node:test";
import { ladderGame as ladder } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { lastCardGame } from "../../../src/cloudforest/engine/games/scheduled-rules.mjs";
import { cycleActions } from "../../../src/cloudforest/engine/table-cycle.mjs";
import { handZone } from "../../../src/cloudforest/engine/hands.mjs";

it("OX.18 offers a deck press when there is no playable card", () => {
	const seat = "first";
	const blank = {
		phase: "choose",
		turnSeat: seat,
		zones: { [handZone(seat)]: [] },
	};
	const blocked = {
		...blank,
		zones: { [handZone(seat)]: ["miss"], pile: ["follow"] },
		cardPlaces: {
			miss: { kind: "number", suit: "cone", rank: "2" },
			follow: { kind: "number", suit: "leaf", rank: "3" },
		},
		lastCard: { followSuit: "leaf", followCard: "follow" },
	};
	assert.deepEqual(cycleActions(blocked, lastCardGame, {}), [
		{ type: "draw", seat },
	]);
	assert.deepEqual(cycleActions({ ...blank, ladder: {} }, ladder, {}), [
		{ type: "draw", seat },
	]);
});
