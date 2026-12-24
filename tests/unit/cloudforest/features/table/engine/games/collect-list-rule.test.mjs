import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveCollectListRule } from "../../../../../../../src/cloudforest/features/table/engine/games/collect-list-rule.mjs";

const rule = {
	id: "collect",
	defaultListEntries: 4,
	unit: "services",
	entryCopies: 2,
	listKits: [
		{ services: 4, easy: 2, hard: 2 },
		{ services: 6, easy: 4, hard: 2 },
	],
};

it("takes the requested kit and preserves the other play settings", () => {
	assert.deepEqual(resolveCollectListRule(rule, 6), {
		id: "collect",
		entryCopies: 2,
		fixedListEntries: 6,
		targetKitByType: { easy: 4, hard: 2 },
	});
});

it("passes through a game with no list settings", () => {
	const flash = { id: "flash", boardSize: 6 };
	assert.equal(resolveCollectListRule(flash, undefined), flash);
});

it("refuses a list size absent from the rules", () => {
	assert.throws(() => resolveCollectListRule(rule, 5), TypeError);
});
