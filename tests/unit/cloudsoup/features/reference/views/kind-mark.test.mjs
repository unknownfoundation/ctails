import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";

it("no kind mark carries an outline: Cost’s diamond is drawn like the other three", () => {
	const readStyleToken = readFileSync(
		resolveSourceUrl("src/cloudsoup/features/reference/views/panel.css"),
		"utf8",
	);
	const markRules = [
		...readStyleToken.matchAll(/([^{}]*\.mark(?![\w-])[^{}]*)\{([^}]*)\}/g),
	];
	assert.ok(markRules.length > 0);
	for (const [, selector, body] of markRules) {
		assert.doesNotMatch(body, /box-shadow|outline|border:/, selector.trim());
	}
});
