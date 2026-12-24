import assert from "node:assert/strict";
import { it } from "node:test";
import { isNonEmptyText } from "../../../../check/texts/is-non-empty-text.mjs";

it("accepts a string with visible text and rejects blank and non-text values", () => {
	assert.equal(isNonEmptyText("  Storage \n"), true);
	for (const value of ["", " \t\r\n\u00a0", null, 3, ["Storage"]])
		assert.equal(isNonEmptyText(value), false);
});
