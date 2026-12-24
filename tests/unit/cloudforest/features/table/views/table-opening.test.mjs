// sends the same supplied Rules address to the table and Pause.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintRulesAddress } from "../../../../../../src/cloudforest/features/table/views/table-opening.mjs";

it("sends the same supplied Rules address to the table and Pause", () => {
	const tableRules = {},
		pauseRules = {};
	paintRulesAddress(
		{ getElementById: (id) => (id === "rules-open" ? tableRules : null) },
		(selector) =>
			selector === '[data-paused-tool="rules"]' ? pauseRules : null,
		"rules-flash.html#cards",
	);
	assert.deepEqual(tableRules, { href: "rules-flash.html#cards" });
	assert.deepEqual(pauseRules, tableRules);
});
