// draws a hidden ending with focusable heading and accessible starting actions.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderEndingScreen } from "../../../../../../src/cloudforest/features/ending/views/ending-screen.mjs";

it("draws a hidden ending with focusable heading and accessible starting actions", () => {
	const html = renderEndingScreen({
		drawing: '<defs>\n    <g id="podium-fox-head"/>\n</defs>',
		animals: ["fox"],
		masthead: "<figure>Forest</figure>",
		renderWord: (key) =>
			({
				"leave.other": "Other game",
				"leave.again": "Play again",
				"end.missed": "Missed",
			})[key],
	});
	assert.match(html, /aria-labelledby="end-heading" hidden/);
	assert.match(html, /<h1 id="end-heading" tabindex="-1">/);
	assert.match(html, /id="end-other" href="index.html".*Other game/);
	assert.match(html, /id="end-again" type="button".*Play again/);
});
