// draws a hidden ending with focusable heading and accessible starting actions.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderEndingScreen } from "../../../../../../src/cloudforest/features/ending/views/ending-screen.mjs";

const ARIA_LABELLEDBY_END_HEADING_PATTERN =
	/aria-labelledby="end-heading" hidden/;
const H1_ID_END_HEADING_PATTERN = /<h1 id="end-heading" tabindex="-1">/;
const ID_END_OTHER_HREF_PATTERN =
	/id="end-other" href="index.html".*Other game/;
const ID_END_AGAIN_TYPE_PATTERN = /id="end-again" type="button".*Play again/;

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
	assert.match(html, ARIA_LABELLEDBY_END_HEADING_PATTERN);
	assert.match(html, H1_ID_END_HEADING_PATTERN);
	assert.match(html, ID_END_OTHER_HREF_PATTERN);
	assert.match(html, ID_END_AGAIN_TYPE_PATTERN);
});
