// The generated references describe the current Forest board and timing.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

describe("The Forest board references", () => {
	it("F10 describes the live question", () => {
		const states = readFileSync(
			new URL("../../../../docs/cloudforest/states.md", import.meta.url),
			"utf8",
		);
		assert.match(states, /\?state=played[^\n]*lit table/);
	});
});
