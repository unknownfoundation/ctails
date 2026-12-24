import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../../../../src/shared/build/html.mjs";
import { renderReadingReport } from "../../../../../../src/cloudballoon/build/templates/feature-markup.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderEndReport } from "../../../../../../src/cloudballoon/build/templates/quiz/end-report.mjs";

it("draws the ordinary miss list and the separate summit count from supplied values", () => {
	const html = renderEndReport({
		right: 2,
		missed: '<li id="miss">One</li>',
		missedCount: 1,
		total: 3,
		renderMasthead: () => "<header></header>",
		renderLabelledWord: (key) => key,
		renderCountedWord: (key, count) => key + "=" + count,
	});
	assert.match(html, /id="end-heading"[^>]*>end.right=2 end.review=1/);
	assert.match(html, /<ol class="missed">\s*<li id="miss">One<\/li>/);
	assert.match(html, /id="summit-heading"[^>]*>end.right=3 end.none/);
	assert.match(html, /href="index.html"/);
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
