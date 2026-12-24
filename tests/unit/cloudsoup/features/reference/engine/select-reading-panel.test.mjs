import assert from "node:assert/strict";
import { it } from "node:test";
import {
	calculatePanelReadingLine,
	resolveReadingPanel,
} from "../../../../../../src/cloudsoup/features/reference/engine/select-reading-panel.mjs";

it("uses a quarter of the screen below the tabs unless the minimum gap is greater", () => {
	assert.equal(calculatePanelReadingLine(100, 500, 60), 200);
	assert.equal(calculatePanelReadingLine(100, 500, 120), 220);
});

it("chooses the next panel where the line touches two boundaries", () => {
	const panels = () => [
		{ panel: "first", bounds: { top: 10, bottom: 80 } },
		{ panel: "second", bounds: { top: 80, bottom: 120 } },
	];
	assert.equal(
		resolveReadingPanel({
			panels,
			line: 80,
			targetPanel: null,
			targetBounds: null,
			top: 0,
			viewportHeight: 400,
			gap: 0,
			atEnd: () => null,
		}),
		"second",
	);
});

it("retains a visible addressed panel at the sticky tab gap", () => {
	assert.equal(
		resolveReadingPanel({
			panels: () => [],
			line: 100,
			targetPanel: "addressed",
			targetBounds: { top: 18 },
			top: 20,
			viewportHeight: 300,
			gap: 2,
			atEnd: () => "last",
		}),
		"addressed",
	);
});

it("falls back to the last panel supplied at the end of reading", () => {
	assert.equal(
		resolveReadingPanel({
			panels: () => [],
			line: 100,
			targetPanel: "addressed",
			targetBounds: { top: 300 },
			top: 20,
			viewportHeight: 300,
			gap: 2,
			atEnd: () => "last",
		}),
		"last",
	);
});
