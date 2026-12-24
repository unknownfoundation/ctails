// A rules reading labels the active game and gives the reader a home link.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderRulesHeading } from "../../../../../../src/cloudforest/features/rules/views/rules-heading.mjs";

it("labels the active game and gives Back its published target", () => {
	const html = renderRulesHeading("ladder", {
		renderWord: String,
		use: () => "",
	});
	assert.ok(html.includes('data-engine="ladder"'));
	assert.ok(html.includes('data-label="game.ladder">game.ladder'));
	assert.ok(html.includes('rules-back" href="index.html"'));
});
