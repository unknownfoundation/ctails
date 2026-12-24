// removes the stale deck description when the count is hidden.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintDeckStatus } from "../../../../../../src/cloudforest/features/table/views/deck-status.mjs";

it("removes the stale deck description when the count is hidden", () => {
	const attributes = { "aria-description": "5 cards", other: "kept" };
	const stack = {
		removeAttribute: (name) => {
			delete attributes[name];
		},
	};
	const badge = { closest: () => stack },
		holder = {};
	paintDeckStatus({
		table: {},
		findElement: (selector) =>
			selector.endsWith(".deck-left") ? badge : holder,
		counted: false,
		readLabels: () => assert.fail("A hidden count does not need labels"),
	});
	assert.deepEqual(attributes, { other: "kept" });
	assert.equal(holder.hidden, true);
	assert.equal(badge.hidden, true);
});
