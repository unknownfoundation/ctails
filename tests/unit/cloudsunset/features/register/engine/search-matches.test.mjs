import assert from "node:assert/strict";
import test from "node:test";
import { buildSearchMatches } from "../../../../../../src/cloudsunset/features/register/engine/search-matches.mjs";

test("matches either authored name of a rename using normalized input", () => {
	assert.deepEqual(buildSearchMatches(" New ", ["old → new", "different"]), {
		query: "new",
		matches: [true, false],
		count: 1,
	});
});

test("clearing the query restores every name including one with no text", () => {
	assert.deepEqual(buildSearchMatches("  ", ["old", "", "new"]), {
		query: "",
		matches: [true, true, true],
		count: 3,
	});
});
