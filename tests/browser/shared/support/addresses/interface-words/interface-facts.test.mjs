// The word runner exempts product facts in the pseudo-locale.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { pageFacts } from "./facts.mjs";

test("the Forest word runner includes settings and name facts without locale annotations", (context) => {
	const root = buildCheckFixtureTree({
		"src/cloudforest/config/site.mjs":
			'export default { namesWithFigures: ["Example licence 4.0"] };',
		"src/cloudforest/locales/names.schema.json": {
			items: { properties: { name: {} } },
		},
		"src/cloudforest/locales/names.mjs": {
			entries: [{ name: "Example Name" }],
			_note: "Source comment",
		},
		"src/cloudforest/config/records/deck/pages.mjs": [
			{ service: { name: "Amazon Example" } },
		],
	});

	context.after(stopFixtureTrees);
	assert.deepEqual(
		pageFacts(root, "cloudforest"),
		new Set([
			"Amazon Example",
			"Example licence 4.0",
			"Example",
			"Example Name",
		]),
	);
});
