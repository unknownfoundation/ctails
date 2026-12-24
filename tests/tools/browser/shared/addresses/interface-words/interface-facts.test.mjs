// The word runner exempts product facts in the pseudo-locale.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { pageFacts } from "../../../../../browser/shared/addresses/interface-words/facts.mjs";

test("the Forest word runner includes facts from a source settings module", (context) => {
	const root = buildCheckFixtureTree({
		"src/cloudforest/config/site.mjs":
			'export default { namesWithFigures: ["Example licence 4.0"] };',
		"data/cloudforest/deck/pages.json": [
			{ service: { name: "Amazon Example" } },
		],
	});

	context.after(stopFixtureTrees);
	assert.deepEqual(
		pageFacts(root, "cloudforest"),
		new Set(["Amazon Example", "Example licence 4.0", "Example"]),
	);
});
