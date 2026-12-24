import assert from "node:assert/strict";
import { it } from "node:test";
import { compareText } from "../../../src/shared/compare-text.mjs";

it("orders identifiers by their language-independent string order", () => {
	assert.deepEqual(["seat-2", "seat-10", "a", "Z", "ä"].sort(compareText), [
		"Z",
		"a",
		"seat-10",
		"seat-2",
		"ä",
	]);
	assert.equal(compareText("same", "same"), 0);
	assert.equal(compareText("a", "z"), -1);
	assert.equal(compareText("z", "a"), 1);
});
