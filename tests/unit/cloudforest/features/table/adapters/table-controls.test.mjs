// keeps the physical card and rejects a non-card press.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readPressedCard } from "../../../../../../src/cloudforest/features/table/adapters/table-controls.mjs";

it("keeps the physical card and rejects a non-card press", () => {
	const hand = { dataset: { card: "card:7" } };
	const button = {
		matches: () => true,
		closest: (selector) => (selector === ".hand > li" ? hand : null),
	};
	assert.deepEqual(readPressedCard(button), { row: hand, id: "card:7" });
	assert.equal(readPressedCard({ matches: () => false }), undefined);
});
