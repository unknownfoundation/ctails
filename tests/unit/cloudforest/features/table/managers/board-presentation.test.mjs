// The player can take back either selected answer when the choice count is full.
import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareBoardPresentation } from "../../../../../../src/cloudforest/features/table/managers/board-presentation.mjs";

it("keeps the selected choices actionable after the answer count is full", () => {
	const question = {
		id: "q",
		mode: "choose",
		required: 2,
		choices: ["a", "b", "c"],
		picks: ["a", "b"],
	};
	const actions = [
		{ type: "pick", choice: "a" },
		{ type: "pick", choice: "b" },
	];
	const card = {
		id: "q",
		choiceLabels: { a: "First", b: "Second", c: "Third" },
		page: { service: "The service" },
		stripHidden: false,
	};
	const board = prepareBoardPresentation({
		table: { question },
		actions,
		cards: new Map([["q", card]]),
	});
	const rows = board.readQuestion().choiceList().rows;
	assert.deepEqual(
		rows.map(({ action, role, picked, picksFull }) => [
			action?.choice,
			role,
			picked,
			picksFull,
		]),
		[
			["a", "checkbox", true, false],
			["b", "checkbox", true, false],
			[undefined, "checkbox", false, true],
		],
	);
});
