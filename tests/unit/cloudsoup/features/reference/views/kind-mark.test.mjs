import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";

const BOX_SHADOW_OUTLINE_BORDER_PATTERN = /box-shadow|outline|border:/;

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
		assert.doesNotMatch(
			body,
			BOX_SHADOW_OUTLINE_BORDER_PATTERN,
			selector.trim(),
		);
	}
});
