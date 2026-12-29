// replaces the history entry with the selected query and its original fragment.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildCurrentAddress,
	writeCurrentVisitAddress,
} from "../../../../src/cloudforest/adapters/page-history.mjs";

it("replaces the history entry with the selected query and its original fragment", () => {
	const calls = [];
	const current = { pathname: "/cloudforest/index.html", hash: "#main" };
	const state = { forestRulesTable: true };
	const view = { history: { replaceState: (...args) => calls.push(args) } };
	writeCurrentVisitAddress(
		state,
		buildCurrentAddress(
			"screen=table&game=flash&state=question&pause=pressed",
			current,
		),
		view,
	);
	assert.deepEqual(calls, [
		[
			state,
			"",
			"/cloudforest/index.html?screen=table&game=flash&state=question&pause=pressed#main",
		],
	]);
});
