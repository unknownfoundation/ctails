// wraps from the last seat to the first in clockwise order.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	listSeatsFromStarter,
	findClockwiseSeat,
} from "../../../../../../src/cloudforest/features/table/engine/hands.mjs";

it("wraps from the last seat to the first in clockwise order", () => {
	assert.deepEqual(listSeatsFromStarter(["a", "b", "c"], "c"), ["c", "a", "b"]);
	assert.equal(
		findClockwiseSeat(
			{ seats: [{ id: "a" }, { id: "b" }, { id: "c" }] },
			"c",
			1,
		),
		"a",
	);
});
