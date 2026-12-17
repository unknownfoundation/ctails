import assert from "node:assert/strict";
import { it } from "node:test";
import { readKeyboardCorePath } from "../../../../check/keyboard/settings.mjs";

it("uses the shared keyboard core location for a product without its own placement", () => {
	assert.equal(
		readKeyboardCorePath("cloud-lab"),
		"src/cloud-lab/features/core.mjs",
	);
});
