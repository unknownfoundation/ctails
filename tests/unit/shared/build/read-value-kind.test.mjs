import assert from "node:assert/strict";
import { it } from "node:test";
import { readValueKind } from "../../../../src/shared/build/read-value-kind.mjs";

it("keeps null, arrays and integers distinct from their broader value kinds", () => {
	assert.deepEqual([null, [], {}, 2, 1.5, "2", false].map(readValueKind), [
		"null",
		"array",
		"object",
		"integer",
		"number",
		"string",
		"boolean",
	]);
});
