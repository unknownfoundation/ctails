import assert from "node:assert/strict";
import test from "node:test";
import {
	listAheadPeriods,
	listQuarterTicks,
	listNewestFirst,
} from "../../../../../../src/cloudsunset/features/register/engine/periods.mjs";

test("keeps the end of December through the November midpoint", () => {
	for (const day of ["2026-11-15", "2026-11-16", "2026-11-17"]) {
		const [current, next] = listAheadPeriods(day, "2026-01-01", "2027-12-31");
		assert.equal(current.last, "2026-12-31", day);
		assert.equal(next.first, "2027-01-01", day);
	}
});

test("keeps a single destination when the selected day ends the last quarter", () => {
	assert.deepEqual(listAheadPeriods("2026-12-31", "2026-12-01", "2026-12-31"), [
		{
			id: "ends-2026-12",
			first: "2026-12-31",
			last: "2026-12-31",
			shownFirst: "2026-12-31",
			reachesBack: true,
		},
	]);
});

test("labels January ticks as years across the window boundary", () => {
	assert.deepEqual(listQuarterTicks("2026-11-01", "2027-06-30"), [
		{ day: "2027-01-01", year: 2027 },
		{ day: "2027-04-01", year: null },
	]);
});

test("sorts equal dates by both names' register names", () => {
	const records = [
		{ kind: "entry", record: { name: "Zebra", key_day: "2027-01-02" } },
		{
			kind: "rename",
			record: { old_name: "apple", new_name: "Zulu" },
			keyDay: { day: "2027-01-02" },
		},
		{ kind: "entry", record: { name: "A", key_day: null } },
	];
	assert.deepEqual(listNewestFirst(records), [
		records[1],
		records[0],
		records[2],
	]);
});

test("a future quarter starts on its first day instead of repeating the selected day", () => {
	const [quarter, later] = listAheadPeriods(
		"2026-11-16",
		"2026-10-01",
		"2027-06-30",
	);
	assert.deepEqual(
		[
			quarter.id,
			quarter.first,
			quarter.shownFirst,
			quarter.reachesBack,
			later.id,
			later.first,
			later.shownFirst,
			later.reachesBack,
		],
		[
			"ends-2026-11",
			"2026-10-01",
			"2026-11-16",
			true,
			"ends-2027-01",
			"2027-01-01",
			"2027-01-01",
			false,
		],
	);
});
