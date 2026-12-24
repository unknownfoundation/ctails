import { it } from "node:test";
import assert from "node:assert/strict";
import {
	buildCheckFixtureTree,
	runCheck,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const INVALID_WEIGHT_SETTINGS_PATTERN =
	/weight-budgets\.mjs needs a positive default byte limit and a sites object/;

const BUDGET_PATH = "scripts/shared/config/weight-budgets.mjs";

it("weighs a loader part by its physical bytes using the supplied budget module", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		[BUDGET_PATH]: { default: 8, sites: {} },
		"src/nimbus/build/config.mjs": {
			parts: { out: "nimbus/parts", files: [{ name: "test" }] },
		},
		"dist/nimbus/index.html": "Page",
		"dist/nimbus/parts/test.js": "©".repeat(5),
	});
	const result = runCheck("weight", root);
	assert.equal(result.code, 1, result.stderr);
	assert.deepEqual(result.lines, [
		"weight: nimbus: 1 pages, largest 4 bytes, dist/nimbus/index.html",
		"weight: dist/nimbus/parts/test.js: 10 bytes, over the budget of 8 a part",
		"weight: 1 built pages read, 1 held loader parts read, 1 finding",
	]);
});

it("reports an invalid budget policy as an execution failure", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		[BUDGET_PATH]: { default: 0, sites: {} },
		"dist/nimbus/index.html": "Page",
	});
	const result = runCheck("weight", root);
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines, []);
	assert.match(result.stderr, INVALID_WEIGHT_SETTINGS_PATTERN);
});
