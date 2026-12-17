// Repository order follows code units across case, numbers and Unicode.
import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";

it("orders text by code units without using the host locale", () => {
	const values = ["ä", "_", "2", "A", "z", "a", "10"];

	assert.deepEqual(values.toSorted(calculateTextOrder), [
		"10",
		"2",
		"A",
		"_",
		"a",
		"z",
		"ä",
	]);
	assert.equal(calculateTextOrder("A", "A"), 0);
});
