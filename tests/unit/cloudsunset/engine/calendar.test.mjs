import assert from "node:assert/strict";
import test from "node:test";
import {
	calculateRegisterWindow,
	calculateClampedLinePosition,
	compareOrdered,
	countDaysBetween,
	formatIsoMonth,
	formatUtcDayIndex,
	resolveMonthRangeShape,
	calculateUtcDayIndex,
} from "../../../../src/cloudsunset/engine/calendar.mjs";

test("clamps the starting day to the last day of the shorter month", () => {
	assert.deepEqual(calculateRegisterWindow("2024-03-31", ["2025-03-02"], 1), {
		start: "2024-02-29",
		end: "2025-12-31",
		span: 671,
	});
});

test("counts the leap day without a local clock", () => {
	assert.equal(countDaysBetween("2024-02-28", "2024-03-02"), 3);
});

test("uses the checked year when every deadline is earlier", () => {
	assert.equal(
		calculateRegisterWindow("2027-01-03", ["2025-03-02"], 2).end,
		"2027-12-31",
	);
});

test("keeps the line position inside its endpoints", () => {
	assert.deepEqual(
		[-1, 0, 3, 10, 11].map((day) => calculateClampedLinePosition(day, 10)),
		[0, 0, 0.3, 1, 1],
	);
});

test("distinguishes a same-month range from a range across years", () => {
	assert.deepEqual(
		[
			[2027, 0, 2027, 0],
			[2027, 0, 2027, 3],
			[2027, 0, 2028, 0],
		].map((dates) =>
			resolveMonthRangeShape({
				firstYear: dates[0],
				firstMonth: dates[1],
				lastYear: dates[2],
				lastMonth: dates[3],
			}),
		),
		["same-month", "same-year", "different-year"],
	);
});

test("round trips a leap day as an index", () => {
	assert.equal(
		formatUtcDayIndex(calculateUtcDayIndex("2024-02-29")),
		"2024-02-29",
	);
});

test("produces all three ordered comparison values", () => {
	assert.deepEqual(
		[
			compareOrdered("a", "b"),
			compareOrdered("a", "a"),
			compareOrdered("b", "a"),
		],
		[-1, 0, 1],
	);
});

test("subtracting months across January uses a twelve-month year", () => {
	assert.equal(
		calculateRegisterWindow("2027-01-31", [], 2).start,
		"2026-11-30",
	);
});

test("the ISO month keeps exactly the year and month", () => {
	assert.equal(formatIsoMonth("2027-01-12"), "2027-01");
});
