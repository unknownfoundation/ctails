import assert from "node:assert/strict";
import test from "node:test";
import { buildRegisterDays } from "../../../../../../src/cloudsunset/features/register/engine/register-days.mjs";

const wordsFor = () =>
	buildRegisterDays({
		start: "2026-12-29",
		span: 8,
		checkedOn: "2026-12-31",
		ends_all: ["2027-01-03"],
		groups: [{ id: "ends-2027", first: "2027-01-01", last: "2027-01-06" }],
		months: [
			"Jan",
			"Feb",
			"Mar",
			"Apr",
			"May",
			"Jun",
			"Jul",
			"Aug",
			"Sep",
			"Oct",
			"Nov",
			"Dec",
		],
		day: "{day} {month} {year}",
		monthYear: "{month} {year}",
		range: "{first} – {last}",
		inOneDay: "{count} day",
		inDays: "{count} days",
		near: 1,
		mid: 4,
	});

test("the payload dates share one UTC index across a change of year", () => {
	const days = wordsFor();
	assert.deepEqual(
		[
			days.checkedDayIndex,
			days.ends[0],
			days.groups[0].first,
			days.groups[0].last,
		],
		[2, 5, 3, 8],
	);
	assert.equal(days.formatDayIndexIso(days.ends[0]), "2027-01-03");
});

test("each range names both years only when crossing a year", () => {
	const days = wordsFor();
	assert.equal(days.formatMonthRange(2, 5), "Dec 2026 – Jan 2027");
	assert.equal(days.formatMonthRange(4, 5), "Jan 2027");
});

test("days left keeps the singular count, plural count and passed day distinct", () => {
	const { formatDaysLeft, resolveDayUrgency } = wordsFor();
	assert.deepEqual([-1, 0, 1, 2].map(formatDaysLeft), [
		"",
		"",
		"1 day",
		"2 days",
	]);
	assert.deepEqual(
		[3, 4, 5, 8].map((day) => resolveDayUrgency(3, day)),
		["set", "near", "mid", "far"],
	);
});

test("the first period reaches back and an ordinary future period waits for its start", () => {
	const days = wordsFor();
	assert.deepEqual(
		[
			days.resolvePeriodUrgency(days.groups[0], 0),
			days.resolvePeriodUrgency({ first: 5, last: 8, periodIndex: 1 }, 0),
		],
		["near", "far"],
	);
});

test("a passed period retains its declared label", () => {
	const days = wordsFor();
	assert.deepEqual(
		[
			days.buildFirstPeriodLabel(8, 8, "Own"),
			days.buildFirstPeriodLabel(9, 8, "Own"),
		],
		[{ text: "Jan 2027" }, { markup: "Own" }],
	);
});
