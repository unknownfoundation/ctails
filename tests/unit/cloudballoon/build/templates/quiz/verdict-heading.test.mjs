import assert from "node:assert/strict";
import { it } from "node:test";
import { renderVerdictHeading } from "../../../../../../src/cloudballoon/build/templates/quiz/verdict-heading.mjs";

it("renders the supplied verdict word and gives the heading programmatic focus", () => {
	assert.equal(
		renderVerdictHeading("wrong", "Try again"),
		'<p class="verdict-say verdict-wrong" tabindex="-1">Try again</p>',
	);
	assert.equal(
		renderVerdictHeading("right", "Correct"),
		'<p class="verdict-say verdict-right" tabindex="-1">Correct</p>',
	);
});
