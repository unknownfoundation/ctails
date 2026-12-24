import assert from "node:assert/strict";
import test from "node:test";
import {
	resolveEndUrgency,
	resolvePeriodUrgencyStep,
} from "../../../../../../src/cloudsunset/features/register/engine/urgency.mjs";

test("changes urgency only at the two inclusive boundaries and on the deadline", () => {
	assert.deepEqual(
		[-1, 0, 1, 4, 5, 9, 10].map((end) =>
			resolveEndUrgency({ day: 0, end, nearDays: 4, middleDays: 9 }),
		),
		["set", "set", "near", "near", "mid", "mid", "far"],
	);
});

test("an end falls into the near, middle or far band by the days left, and is set on its own day", () => {
	const nearDays = 7;
	const middleDays = 30;
	const day = 100;
	assert.equal(
		resolveEndUrgency({ day, end: day, nearDays, middleDays }),
		"set",
	);
	assert.equal(
		resolveEndUrgency({ day, end: day - 3, nearDays, middleDays }),
		"set",
	);
	assert.equal(
		resolveEndUrgency({ day, end: day + nearDays, nearDays, middleDays }),
		"near",
	);
	assert.equal(
		resolveEndUrgency({ day, end: day + nearDays + 1, nearDays, middleDays }),
		"mid",
	);
	assert.equal(
		resolveEndUrgency({ day, end: day + middleDays, nearDays, middleDays }),
		"mid",
	);
	assert.equal(
		resolveEndUrgency({ day, end: day + middleDays + 1, nearDays, middleDays }),
		"far",
	);
});

test("a period counts one day to a first end that reaches back, the days to its first day otherwise, and is set once it is over", () => {
	const nearDays = 7;
	const middleDays = 30;
	const day = 100;
	for (const [reachesBack, days, expected] of [
		[true, [0, 3, 7], ["near", "near", "set"]],
		[false, [2, 4, 6, 7], ["mid", "near", "near", "set"]],
	]) {
		assert.deepEqual(
			days.map((selectedDay) =>
				resolvePeriodUrgencyStep({
					period: { first: 4, last: 7, reachesBack },
					day: selectedDay,
					nearDays: 1,
					middleDays: 2,
				}),
			),
			expected,
		);
	}
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day + 20, last: day + 50, reachesBack: true },
			day,
			nearDays,
			middleDays,
		}),
		"near",
	);
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day + 20, last: day + 50, reachesBack: false },
			day,
			nearDays,
			middleDays,
		}),
		"mid",
	);
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day + 90, last: day + 120, reachesBack: false },
			day,
			nearDays,
			middleDays,
		}),
		"far",
	);
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day - 5, last: day + 3, reachesBack: false },
			day,
			nearDays,
			middleDays,
		}),
		"near",
	);
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day - 9, last: day, reachesBack: false },
			day,
			nearDays,
			middleDays,
		}),
		"set",
	);
});
