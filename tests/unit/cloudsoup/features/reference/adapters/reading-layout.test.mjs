import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReadingControls } from "../../../../../../src/cloudsoup/features/reference/adapters/reading-layout.mjs";

it("finds subsequent rows inside the current area and includes the footer", () => {
	const area = {};
	const row = { closest: () => area };
	const before = { compareDocumentPosition: () => 4 };
	const after = { compareDocumentPosition: () => 2 };
	const foot = {};
	const page = {
		selectElements: (_selector, within) => {
			assert.equal(within, area);
			return [before, after];
		},
		browser: { Node: { DOCUMENT_POSITION_PRECEDING: 2 } },
		foot,
	};
	assert.deepEqual(buildReadingControls(page, {}).selectFollowingRows(row), [
		after,
		foot,
	]);
});

it("registers input through the keyboard and through each opening gesture", () => {
	const observed = new Map();
	const page = {
		pageDocument: {
			addEventListener: (type, callback) => observed.set(type, callback),
		},
	};
	const keyboard = {
		observeInput: (callback) => observed.set("keyboard", callback),
	};
	const finish = () => undefined;
	buildReadingControls(page, keyboard).onOpeningGesture(finish);
	assert.deepEqual(
		[...observed],
		[
			["wheel", finish],
			["touchstart", finish],
			["pointerdown", finish],
			["keyboard", finish],
		],
	);
});
