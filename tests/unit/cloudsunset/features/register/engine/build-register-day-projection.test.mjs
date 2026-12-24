import assert from "node:assert/strict";
import test from "node:test";
import { buildRegisterDayProjection } from "../../../../../../src/cloudsunset/features/register/engine/build-register-day-projection.mjs";

const registerPayload = {
	next: 1,
	ends: "ends",
	ended: "ended",
	keys: { ends: "row.ends", ended: "status.ended" },
};

const groups = [{ id: "ends-january", first: 0, last: 6 }];
const daysText = new Map([
	[0, ""],
	[1, "1 day"],
	[3, "3 days"],
	[4, "4 days"],
]);
const urgency = new Map([
	[0, "set"],
	[1, "near"],
	[3, "mid"],
	[4, "far"],
]);
const entryRecords = [
	{ id: "first", name: "First", end: 3, endYear: 2027 },
	{ id: "last", name: "Last", end: 6, endYear: 2027 },
];
const dated = entryRecords.map(({ id, end }) => ({ id, end, isNext: true }));
const cells = [{ group: groups[0] }];
const project = (day) =>
	buildRegisterDayProjection(day, {
		checkedDayIndex: 1,
		ends: [3, 6],
		groups,
		formatDaysLeft: (left) => daysText.get(left),
		resolveDayUrgency: (index, end) => urgency.get(end - index),
		resolvePeriodUrgency: (_group, index) =>
			new Map([
				[2, "near"],
				[3, "near"],
				[6, "set"],
			]).get(index),
		registerPayload,
		entryRecords,
		versionRecords: [],
		dated,
		cells,
		periodPlates: cells,
	});

test("a deadline gives Next to go to the following entry", () => {
	const before = project(2);
	const on = project(3);
	assert.deepEqual(
		before.annotations.map(
			({ daysText: annotationDaysText, labelKey, isVisible }) => [
				annotationDaysText,
				labelKey,
				isVisible,
			],
		),
		[
			["1 day", "row.ends", true],
			["4 days", "row.ends", false],
		],
	);
	assert.deepEqual(
		on.annotations.map(
			({ daysText: annotationDaysText, labelKey, isVisible }) => [
				annotationDaysText,
				labelKey,
				isVisible,
			],
		),
		[
			["", "status.ended", false],
			["3 days", "row.ends", true],
		],
	);
});

test("a passed tile retains its historical count even when no deadline is ahead", () => {
	const { tiles, ahead, gone, total } = project(6);
	assert.deepEqual(
		[ahead, gone, total, tiles[0].passed, tiles[0].urgency, tiles[0].count],
		[0, 2, 2, true, "set", 2],
	);
});
