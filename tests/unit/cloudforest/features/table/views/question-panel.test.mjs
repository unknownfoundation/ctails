// The display uses the supplied suit, question actions and timing state.

import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintQuestionPanel } from "../../../../../../src/cloudforest/features/table/views/question-panel.mjs";

it("clears a stale suit and supplies the timer markup for a timed question", () => {
	const changed = new Map();
	const dialog = {
		dataset: {},
		toggleAttribute: (name, value) => changed.set(name, value),
	};
	const panel = { dataset: { suit: "leaf" } };
	const timer = {};
	const content = {};
	const actions = {};
	const context = {};
	const nodes = {
		".question-panel": panel,
		".question-timer": timer,
		".question-content": content,
		".question-actions": actions,
		".question-context": context,
	};
	paintQuestionPanel(dialog, (name) => nodes[name], "ladder", "clock", {
		revealed: false,
		timed: true,
		card: "q",
		suit: null,
		band: "low",
		header: "source",
		body: "prompt",
		actions: "pick",
	});
	assert.deepEqual(panel.dataset, { band: "low", card: "q" });
	assert.deepEqual(
		[timer.innerHTML, content.innerHTML, actions.innerHTML],
		["clock", "prompt", "pick"],
	);
});

{
	const read = readOwnedSource;

	it("OW.11 the revealed answer keeps the highlight and the footer gap", () => {
		const css = read("features/table/views/question.css");
		assert.doesNotMatch(
			css,
			/\[data-revealed\][^{]*h2\.ask[^}]+background:\s*transparent/,
		);
		assert.match(
			css,
			/\.question-window \.question-actions\s*\{[^}]*padding-block-start:\s*var\(--window-row-gap\)/,
		);
	});
}
