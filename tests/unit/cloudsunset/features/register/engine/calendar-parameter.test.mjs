// The Sunset dial accepts calendar addresses with exact month or day spelling.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { countDaysBetween } from "../../../../../../src/cloudsunset/engine/calendar.mjs";
import { parseDayParameter as dayFromParameter } from "../../../../../../src/cloudsunset/features/register/engine/calendar-parameter.mjs";

const dial = {
	calculateDayIndex: (day) => countDaysBetween("2024-02-27", day),
	span: 5,
};

describe("Sunset calendar parameter", () => {
	it("validates leap days and exact month or day forms before clamping", () => {
		for (const [value, expected] of [
			["2024-02-29", 2],
			["2024-03", 3],
			["2024-02", 0],
			["2023-02-28", 0],
			["2100-03-01", 5],
			["2023-02-29", null],
			["2024-02-30", null],
			["2100-02-29", null],
			["2024-13-01", null],
			["2024-00", null],
			["2024-04-31", null],
			["2024-03-00", null],
			["2024-2-29", null],
			["2024-02-29\n", null],
			["2024-02-29T00:00:00Z", null],
			["", null],
			[null, null],
		])
			assert.equal(dayFromParameter(value, dial), expected, String(value));
	});

	it("accepts a primitive month and refuses its boxed spelling", () => {
		assert.equal(dayFromParameter("2024-03", dial), 3);
		assert.equal(dayFromParameter(new String("2024-03"), dial), null);
	});
});
