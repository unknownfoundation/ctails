import assert from "node:assert/strict";
import { it } from "node:test";
import { connectPlacementView } from "../../../../../src/cloudsoup/features/phone-layers/placement-view.mjs";

it("leaves results already placed in search alone", () => {
	const search = { appendChild: () => assert.fail("moved the results") };
	const drop = { parentNode: search };
	connectPlacementView({ search, drop }).placeResultsInSearch();
	assert.equal(drop.parentNode, search);
});

it("places desktop results before the reading column's first child", () => {
	const supplied = {};
	const drop = {};
	const moves = [];
	const main = {
		firstChild: supplied,
		insertBefore: (...args) => moves.push(args),
	};
	connectPlacementView({ main, drop }).placeResultsInMain();
	assert.deepEqual(moves, [[drop, supplied]]);
});
