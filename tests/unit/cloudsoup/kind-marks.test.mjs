// The four kinds' marks differ by shape and colour alone, in the pinned row and in the section heads alike.
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";

it("no kind mark carries an outline: Cost’s diamond is drawn like the other three", () => {
	const css = readFileSync(
		resolveSourceUrl("src/cloudsoup/features/reference/views/panel.css"),
		"utf8",
	);
	const markRules = [
		...css.matchAll(/([^{}]*\.mark(?![\w-])[^{}]*)\{([^}]*)\}/g),
	];
	assert.ok(markRules.length > 0);
	for (const [, selector, body] of markRules) {
		assert.doesNotMatch(body, /box-shadow|outline|border:/, selector.trim());
	}
});
