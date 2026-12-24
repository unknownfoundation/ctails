// How soon an end is, as the build decides it for a row, a Next to go item, a tile and a plate: one scale, one
// function from a day and an end.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { resolveSourceUrl } from "../../../../../scripts/shared/testing/roots.mjs";
import {
	resolveEntryPeriodUrgency as resolvePeriodUrgency,
	resolveEntryEndUrgency as resolveDayUrgency,
} from "../../../../../src/cloudsunset/build/content/register-model.mjs";
import { readSourceRecord } from "../../../../../src/shared/build/source-record.mjs";
import { calculateTextOrder } from "../../../../../scripts/shared/repository/calculate-text-order.mjs";

const periodEndCases = (last) => [
	[dayPlus(last, -1), "near"],
	[last, "set"],
	[dayPlus(last, 1), "set"],
];

const SETTINGS = resolveSourceUrl("src/cloudsunset/config/site.mjs");

// the scale's limits: an end is near up to nearDays days away, mid up to middleDays, far beyond
const { nearDays: NEAR_DAYS, middleDays: MIDDLE_DAYS } = readSourceRecord(
	readFileSync(fileURLToPath(SETTINGS), "utf8"),
);

const DAY_MS = 24 * 60 * 60 * 1000;

const FAR_OFF_DAYS = 1000;

const CHECKED = "2026-11-24";

// a quarter after the first; the first quarter reaches back to the day shown
const LATER_PERIOD = {
	first: "2027-04-01",
	last: "2027-06-30",
	reachesBack: false,
};

const FIRST_PERIOD = {
	first: "2026-10-01",
	last: "2027-03-31",
	reachesBack: true,
};

const DAYS_INTO_THE_PERIOD = 10;

const dayPlus = (iso, days) =>
	new Date(Date.parse(`${iso}T00:00:00Z`) + days * DAY_MS)
		.toISOString()
		.slice(0, 10);

describe("The steps of the urgency scale in the build", () => {
	it("tells how soon an end is from a day and the end: set from the end day on, near to the near limit, mid to the mid limit, far beyond, one day either side of each limit", () => {
		const cases = [
			[-1, "set"],
			[0, "set"],
			[1, "near"],
			[NEAR_DAYS - 1, "near"],
			[NEAR_DAYS, "near"],
			[NEAR_DAYS + 1, "mid"],
			[MIDDLE_DAYS - 1, "mid"],
			[MIDDLE_DAYS, "mid"],
			[MIDDLE_DAYS + 1, "far"],
			[FAR_OFF_DAYS, "far"],
		];
		for (const [daysLeft, step] of cases)
			assert.equal(
				resolveDayUrgency(CHECKED, dayPlus(CHECKED, daysLeft)),
				step,
				`${daysLeft} days left`,
			);
	});

	it("gives no step but the ones its key tells, to an end that has not come", () => {
		const steps = new Set();
		for (let daysLeft = 1; daysLeft <= MIDDLE_DAYS + NEAR_DAYS; daysLeft++)
			steps.add(resolveDayUrgency(CHECKED, dayPlus(CHECKED, daysLeft)));
		assert.deepEqual([...steps].sort(calculateTextOrder), [
			"far",
			"mid",
			"near",
		]);
	});

	it("gives a period after the first the step of its first day, near within it and set from its last day on, one day either side of each limit", () => {
		const { first, last } = LATER_PERIOD;
		const cases = [
			[dayPlus(first, -(MIDDLE_DAYS + 1)), "far"],
			[dayPlus(first, -MIDDLE_DAYS), "mid"],
			[dayPlus(first, -(MIDDLE_DAYS - 1)), "mid"],
			[dayPlus(first, -(NEAR_DAYS + 1)), "mid"],
			[dayPlus(first, -NEAR_DAYS), "near"],
			[dayPlus(first, -(NEAR_DAYS - 1)), "near"],
			[first, "near"],
			[dayPlus(first, DAYS_INTO_THE_PERIOD), "near"],
			...periodEndCases(last),
		];
		for (const [day, step] of cases)
			assert.equal(resolvePeriodUrgency(LATER_PERIOD, day), step, `on ${day}`);
	});

	it("gives the first period, which reaches back to the day shown, near on every day before its last and set from its last day on", () => {
		const { first, last } = FIRST_PERIOD;
		const cases = [
			[dayPlus(first, -FAR_OFF_DAYS), "near"],
			[dayPlus(first, -1), "near"],
			[CHECKED, "near"],
			...periodEndCases(last),
		];
		for (const [day, step] of cases)
			assert.equal(resolvePeriodUrgency(FIRST_PERIOD, day), step, `on ${day}`);
	});
});
