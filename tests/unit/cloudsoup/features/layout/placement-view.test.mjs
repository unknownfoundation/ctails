import assert from "node:assert/strict";
import { it } from "node:test";
import { buildPagePlacement as buildPlacementView } from "../../../../../src/cloudsoup/app.mjs";

it("leaves results already placed in search alone", () => {
	const search = { appendChild: () => assert.fail("moved the results") };
	const drop = { parentNode: search };
	buildPlacementView({ search, drop }).paintResultsInSearch();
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
	buildPlacementView({ main, drop }).paintResultsInMain();
	assert.deepEqual(moves, [[drop, supplied]]);
});
