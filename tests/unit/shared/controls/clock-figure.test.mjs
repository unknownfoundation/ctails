import assert from "node:assert/strict";
import { it } from "node:test";
import { formatClockFigure } from "../../../../src/shared/controls/clock-figure.mjs";

it("rolls seconds into minutes and keeps two places for the remaining seconds", () => {
	assert.deepEqual(
		[0, 59, 60, 61].map((seconds) => formatClockFigure(seconds)),
		["0:00", "0:59", "1:00", "1:01"],
	);
});

it("lets the caller give separate minute and second figures their local order", () => {
	assert.equal(
		formatClockFigure(125, ({ minutes, seconds }) => `${seconds}s ${minutes}m`),
		"05s 2m",
	);
});
