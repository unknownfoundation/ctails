import assert from "node:assert/strict";
import { it } from "node:test";
import { requireBrowserLevel } from "../../../../shared/config/bundles.mjs";

it("accepts each pinned browser level and names an unsupported level", () => {
	assert.equal(requireBrowserLevel("esnext"), "esnext");
	assert.equal(
		requireBrowserLevel("baseline-widely-available"),
		"baseline-widely-available",
	);
	assert.throws(
		() => requireBrowserLevel("tomorrow"),
		/unsupported browser level: "tomorrow"/,
	);
	assert.throws(
		() => requireBrowserLevel(null),
		/unsupported browser level: null/,
	);
});
