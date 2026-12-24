import assert from "node:assert/strict";
import { it } from "node:test";
import { readLayoutConfigKeys } from "../../../../check/names/read-config-keys.mjs";

it("separates the registered class key from the setting names inside its layer", () => {
	const findings = [];
	const keys = readLayoutConfigKeys(
		{
			screenClasses: {
				"small-desktop": { "nested-key": 1, cards: [{ height: 24 }] },
			},
		},
		"src/cloudforest/config/table-layout/table.mjs",
		{ forestScreens: new Set(["small-desktop"]), findings },
	);
	assert.deepEqual(findings, []);
	assert.deepEqual(keys, ["screenClasses", "nested-key", "cards", "height"]);
});
