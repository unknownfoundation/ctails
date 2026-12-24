// Only the live table head provides the deferred board address.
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
