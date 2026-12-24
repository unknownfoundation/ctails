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
		resolveReadingPanel(panels, 80, null, null, 0, 400, 0, () => null),
		"second",
	);
});

it("retains a visible addressed panel at the sticky tab gap", () => {
	assert.equal(
		resolveReadingPanel(
			() => [],
			100,
			"addressed",
			{ top: 18 },
			20,
			300,
			2,
			() => "last",
		),
		"addressed",
	);
});

it("falls back to the last panel supplied at the end of reading", () => {
	assert.equal(
		resolveReadingPanel(
			() => [],
			100,
			"addressed",
			{ top: 300 },
			20,
			300,
			2,
			() => "last",
		),
		"last",
	);
});
