// keeps the physical card's authored spoken name.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readCardNameFields } from "../../../../../../src/cloudforest/features/table/adapters/card-face.mjs";

it("keeps the physical card's authored spoken name", () => {
	const card = {
		matches: (selector) => selector === ".collect-face,.last-card-face",
		getAttribute: (name) => (name === "aria-label" ? "Cone seven" : undefined),
	};
	assert.deepEqual(
		readCardNameFields(card, () => assert.fail("Do not read a second name")),
		{ hasOwnName: true, name: "Cone seven" },
	);
});
