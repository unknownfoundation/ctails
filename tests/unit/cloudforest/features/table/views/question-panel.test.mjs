// The display uses the supplied suit, question actions and timing state.

import assert from "node:assert/strict";
import { it } from "node:test";
import { paintQuestionPanel } from "../../../../../../src/cloudforest/features/table/views/question-panel.mjs";
import { readTableProofSource as readOwnedSource } from "../../../../../support/cloudforest/read-table-page-source.mjs";

const DATA_REVEALED_H2_ASK_PATTERN =
	/\[data-revealed\][^{]*h2\.ask[^}]+background:\s*transparent/;

const QUESTION_WINDOW_ACTIONS_PADDING_PATTERN =
	/\.dialog-sheet-foot,\s*\.question-actions\s*\{[^}]*padding-block-start:\s*var\(--window-row-gap\)/;

it("replaces a stale suit and supplies the timer markup for a timed question", () => {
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
	paintQuestionPanel({
		dialog,
		findElement: (name) => nodes[name],
		game: "ladder",
		timerMarkup: "clock",
		view: {
			revealed: false,
			timed: true,
			card: "q",
			suit: "cone",
			band: "low",
			header: "source",
			body: "prompt",
			actions: "pick",
		},
	});
	assert.deepEqual(panel.dataset, { suit: "cone", band: "low", card: "q" });
	assert.deepEqual(
		[timer.innerHTML, content.innerHTML, actions.innerHTML],
		["clock", "prompt", "pick"],
	);
});

{
	const read = readOwnedSource;

	it("the revealed answer keeps the highlight and the footer gap", () => {
		const css = read("features/table/views/question.css");
		assert.doesNotMatch(css, DATA_REVEALED_H2_ASK_PATTERN);
		assert.match(
			read("../shared/windows/sheet-shapes.css"),
			QUESTION_WINDOW_ACTIONS_PADDING_PATTERN,
		);
	});
}
