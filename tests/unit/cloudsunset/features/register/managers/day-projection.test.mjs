import assert from "node:assert/strict";
import test from "node:test";
import { buildDayProjection } from "../../../../../../src/cloudsunset/features/register/managers/day-projection.mjs";
import { setupRegister } from "../../../../../fixtures/cloudsunset/register-fixture.mjs";

test("the deadline changes inclusion and urgency while projecting the same supplied records", (t) => {
	setupRegister(t);
	const before = buildDayProjection(2);
	const on = buildDayProjection(3);
	const after = buildDayProjection(5);
	assert.deepEqual(
		[before, on, after].map(({ ahead, gone, annotations }) => [
			ahead,
			gone,
			annotations[0].urgency,
			annotations[0].isVisible,
		]),
		[
			[2, 0, "near", true],
			[1, 1, "set", false],
			[0, 2, "set", false],
		],
	);
});
