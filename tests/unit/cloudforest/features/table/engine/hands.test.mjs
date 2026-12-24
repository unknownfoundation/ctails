// wraps from the last seat to the first in clockwise order.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	orderSeatsFromStarter,
	clockwiseSeat,
} from "../../../../../../src/cloudforest/features/table/engine/hands.mjs";

it("wraps from the last seat to the first in clockwise order", () => {
	assert.deepEqual(orderSeatsFromStarter(["a", "b", "c"], "c"), [
		"c",
		"a",
		"b",
	]);
	assert.equal(
		clockwiseSeat({ seats: [{ id: "a" }, { id: "b" }, { id: "c" }] }, "c", 1),
		"a",
	);
});
