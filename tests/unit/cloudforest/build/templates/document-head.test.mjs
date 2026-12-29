// Only the live table head provides the deferred board address, and only a rules head ships the family press script.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import {
	renderRulesDocumentHead,
	renderTableDocumentHead,
} from "../../../../../src/cloudforest/build/templates/document-head.mjs";

it("ships the deferred board address and eager script only with the live table head", () => {
	readPageInputs();
	const table = renderTableDocumentHead();
	const rules = renderRulesDocumentHead("ladder");
	assert.ok(table.includes('data-board-views="board-views.js"'));
	assert.ok(table.includes('src="board.js" defer'));
	assert.ok(!rules.includes("data-board-views="));
});

it("waits for the game script only on a game page and gives a rules page the family press script", () => {
	readPageInputs();
	const table = renderTableDocumentHead();
	const rules = renderRulesDocumentHead("ladder");
	assert.ok(table.includes('class="script-not-ready"'));
	assert.ok(!table.includes("shared/sound/press.js"));
	assert.ok(!rules.includes("script-not-ready"));
	assert.ok(
		rules.includes('<script src="../shared/sound/press.js" defer></script>'),
	);
});
