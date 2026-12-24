import assert from "node:assert/strict";
import test from "node:test";
import {
	countDaysUntilPeriod,
	resolveUrgency,
	resolveEndUrgency,
	resolvePeriodUrgencyStep,
} from "../../../../../../src/cloudsunset/features/register/engine/urgency.mjs";

test("changes urgency only at the two inclusive boundaries and on the deadline", () => {
	assert.deepEqual(
		[-1, 0, 1, 4, 5, 9, 10].map((left) => resolveUrgency(left, 4, 9)),
		["set", "set", "near", "near", "mid", "mid", "far"],
	);
});

test("keeps the first qualifying period one day away until it ends", () => {
	assert.deepEqual(
		[0, 3, 7].map((day) =>
			countDaysUntilPeriod({ day, first: 4, last: 7, reachesBack: true }),
		),
		[1, 1, 0],
	);
});

test("keeps a later period at its first day or tomorrow", () => {
	assert.deepEqual(
		[2, 4, 6, 7].map((day) =>
			countDaysUntilPeriod({ day, first: 4, last: 7, reachesBack: false }),
		),
		[2, 1, 1, 0],
	);
});

test("an end falls into the near, middle or far band by the days left, and is set on its own day", () => {
	const near = 7;
	const middle = 30;
	const day = 100;
	assert.equal(resolveEndUrgency({ day, end: day, near, middle }), "set");
	assert.equal(resolveEndUrgency({ day, end: day - 3, near, middle }), "set");
	assert.equal(
		resolveEndUrgency({ day, end: day + near, near, middle }),
		"near",
	);
	assert.equal(
		resolveEndUrgency({ day, end: day + near + 1, near, middle }),
		"mid",
	);
	assert.equal(
		resolveEndUrgency({ day, end: day + middle, near, middle }),
		"mid",
	);
	assert.equal(
		resolveEndUrgency({ day, end: day + middle + 1, near, middle }),
		"far",
	);
});

test("a period counts one day to a first end that reaches back, the days to its first day otherwise, and is set once it is over", () => {
	const near = 7;
	const middle = 30;
	const day = 100;
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day + 20, last: day + 50, reachesBack: true },
			day,
			near,
			middle,
		}),
		"near",
	);
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day + 20, last: day + 50, reachesBack: false },
			day,
			near,
			middle,
		}),
		"mid",
	);
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day + 90, last: day + 120, reachesBack: false },
			day,
			near,
			middle,
		}),
		"far",
	);
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day - 5, last: day + 3, reachesBack: false },
			day,
			near,
			middle,
		}),
		"near",
	);
	assert.equal(
		resolvePeriodUrgencyStep({
			period: { first: day - 9, last: day, reachesBack: false },
			day,
			near,
			middle,
		}),
		"set",
	);
});
