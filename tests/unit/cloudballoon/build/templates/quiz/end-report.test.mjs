import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../../../src/shared/build/html.mjs";
import { renderReadingReport } from "../../../../../../src/cloudballoon/build/templates/feature-markup.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderEndReport } from "../../../../../../src/cloudballoon/build/templates/quiz/end-report.mjs";

const ID_END_HEADING_RIGHT_PATTERN =
	/id="end-heading"[^>]*>end.right=2 end.review=1/;

const OL_CLASS_MISSED_LI_PATTERN =
	/<ol class="missed">\s*<li id="miss">One<\/li>/;

const ID_SUMMIT_HEADING_END_PATTERN =
	/id="summit-heading"[^>]*>end.right=3 end.none/;

const HREF_INDEX_PATTERN = /href="index.html"/;

it("draws the ordinary miss list and the separate summit count from supplied values", () => {
	const html = renderEndReport({
		right: 2,
		missed: '<li id="miss">One</li>',
		missedCount: 1,
		total: 3,
		renderMasthead: () => "<header></header>",
		renderLabelledWord: (key) => key,
		renderCountedWord: (key, count) => `${key}=${count}`,
	});
	assert.match(html, ID_END_HEADING_RIGHT_PATTERN);
	assert.match(html, OL_CLASS_MISSED_LI_PATTERN);
	assert.match(html, ID_SUMMIT_HEADING_END_PATTERN);
	assert.match(html, HREF_INDEX_PATTERN);
});

const byClass = (root, name) =>
	[...listMarkupNodes(root)].filter((node) =>
		node.attributes?.class?.split(" ").includes(name),
	);

it("the report names the right answer and the summit links back to the list", () => {
	const end = [...listMarkupNodes(parseHtml(renderReadingReport()))].find(
		(node) => node.attributes?.id === "end",
	);
	assert.equal(byClass(end, "other-quizzes").length, 1);
	assert.ok(
		byClass(end, "other-quizzes").every((node) =>
			node.attributes.class.split(" ").includes("action-button"),
		),
	);
	const missed = byClass(end, "missed")[0];
	assert.deepEqual(byClass(missed, "mi-answer"), []);
	assert.ok(
		byClass(missed, "missed-correct").every((node) =>
			Boolean(readTextContent(node).trim()),
		),
	);
	assert.ok(byClass(missed, "missed-correct").length > 0);
});
