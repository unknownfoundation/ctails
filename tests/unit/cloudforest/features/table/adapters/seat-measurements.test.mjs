// returns visible hand marks with the edge-rounding pixel.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readSeatMeasurements } from "../../../../../../src/cloudforest/features/table/adapters/seat-measurements.mjs";

it("returns visible hand marks with the edge-rounding pixel", () => {
	const mark = {
		offsetLeft: 3,
		offsetTop: 4,
		offsetWidth: 9,
		offsetHeight: 8,
		dataset: { caption: "service" },
	};
	const seat = {
		querySelector: () => ({ getBoundingClientRect: () => ({ height: 27 }) }),
	};
	const card = { querySelectorAll: () => [{ offsetWidth: 0 }, mark] };
	assert.deepEqual(readSeatMeasurements([seat], [[card]]), {
		plateHeights: [27],
		marks: [[[{ x: 3, y: 4, width: 10, height: 8, isCaption: true }]]],
	});
});
