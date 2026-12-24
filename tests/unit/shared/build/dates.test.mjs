import assert from "node:assert/strict";
import { it } from "node:test";
import {
	formatDayMonthYear,
	formatMonthName,
	renderYearTime,
} from "../../../../src/shared/build/dates.mjs";

const NO_CALENDAR_DAY_PATTERN = /2026-13-01 is no calendar day/;

const NO_CALENDAR_DAY_EXPRESSION = /2026-02-30 is no calendar day/;

it("gives a calendar day its month and year without a leading zero", () => {
	assert.equal(formatDayMonthYear("2030-01-03"), "3 Jan 2030");
	assert.equal(formatDayMonthYear("2028-12-29"), "29 Dec 2028");
});

it("uses the supplied month words in calendar order", () => {
	const months = ["First", "Second"];
	assert.equal(formatMonthName(2030, 1, months), "First");
	assert.equal(formatDayMonthYear("2030-02-11", months), "11 Second 2030");
});

it("renders a year as both the time value and its visible text", () => {
	assert.equal(renderYearTime(2030), '<time datetime="2030">2030</time>');
});

it("refuses a day that does not exist instead of shifting it into the next month", () => {
	assert.throws(
		() => formatDayMonthYear("2026-02-30"),
		new RegExp(NO_CALENDAR_DAY_EXPRESSION),
	);
	assert.throws(
		() => formatDayMonthYear("2026-13-01"),
		new RegExp(NO_CALENDAR_DAY_PATTERN),
	);
	assert.equal(formatDayMonthYear("2028-02-29"), "29 Feb 2028");
});
