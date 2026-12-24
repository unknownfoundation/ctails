import assert from "node:assert/strict";
import { it } from "node:test";
import { requireBrowserLevel } from "../../../../shared/config/bundles.mjs";

const UNSUPPORTED_BROWSER_LEVEL_TOMORROW_PATTERN =
	/unsupported browser level: "tomorrow"/;

const UNSUPPORTED_BROWSER_LEVEL_NULL_PATTERN =
	/unsupported browser level: null/;

it("accepts each pinned browser level and names an unsupported level", () => {
	assert.equal(requireBrowserLevel("esnext"), "esnext");
	assert.equal(
		requireBrowserLevel("baseline-widely-available"),
		"baseline-widely-available",
	);
	assert.throws(
		() => requireBrowserLevel("tomorrow"),
		UNSUPPORTED_BROWSER_LEVEL_TOMORROW_PATTERN,
	);
	assert.throws(
		() => requireBrowserLevel(null),
		UNSUPPORTED_BROWSER_LEVEL_NULL_PATTERN,
	);
});
