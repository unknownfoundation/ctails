// The words adapter chooses the existing plural form and inserts the slot value once.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../src/cloudforest/adapters/board-page.mjs";
import { writeScriptWordsFromPage } from "../../../../src/cloudforest/adapters/script-words.mjs";
import { formatWord } from "../../../../src/cloudforest/shared/script-word-book.mjs";
import { builtDocument } from "../../../fixtures/shared/built-document.mjs";

it("reads a plural form and preserves braces in the supplied name", (test) => {
	const page = builtDocument(
		'<html><body><main id="main"><div id="table"></div></main><script id="words" type="application/json"></script></body></html>',
	);
	page.getElementById("words").textContent =
		'{"score.points":{"one":"{name} earned one point","many":"{name} earned {points} points"}}';
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	globalThis.document = page;
	startBoardPage({ params: {} });
	writeScriptWordsFromPage();
	const read = formatWord;
	assert.equal(
		read("score.points", { name: "Player {one}", points: 2 }, 2),
		"Player {one} earned 2 points",
	);
});
