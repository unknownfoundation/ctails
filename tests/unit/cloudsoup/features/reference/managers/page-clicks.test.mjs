import assert from "node:assert/strict";
import { it } from "node:test";
import { bindPageClicks } from "../../../../../../src/cloudsoup/features/reference/managers/page-clicks.mjs";

const clickRow = ({
	selecting = false,
	control = false,
	disclosure = false,
} = {}) => {
	const row = {};
	const target = {};
	const effects = [];
	let handler;
	bindPageClicks(
		{
			onClick: (click) => {
				handler = click;
			},
			readRowHead: () => disclosure,
			readDisclosureRow: () => row,
			readServiceRow: () => row,
			hasSelection: () => selecting,
			isNativeLink: () => false,
			isNativeControl: () => control,
			isRowOpen: () => false,
			followServiceLink: (selected) => effects.push(["navigate", selected]),
		},
		(...args) => effects.push(args),
	);
	handler({ target });
	return { row, effects };
};

it("follows a service row's name for a plain click away from its controls", () => {
	const { row, effects } = clickRow();
	assert.deepEqual(effects, [["navigate", row]]);
});

it("leaves the service row alone during text selection", () => {
	assert.deepEqual(clickRow({ selecting: true }).effects, []);
});

it("leaves a separate native control's action alone", () => {
	assert.deepEqual(clickRow({ control: true }).effects, []);
});

it("opens the clicked disclosure row with motion", () => {
	const { row, effects } = clickRow({ disclosure: true });
	assert.deepEqual(effects, [[row, true, true]]);
});
