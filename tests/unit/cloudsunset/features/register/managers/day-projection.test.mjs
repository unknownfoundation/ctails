import assert from "node:assert/strict";
import test from "node:test";
import { projectDay } from "../../../../../../src/cloudsunset/features/register/managers/day-projection.mjs";
import { setupRegister } from "../../../../../support/cloudsunset/register-fixture.mjs";

test("the deadline changes inclusion and urgency while projecting the same supplied records", (t) => {
	setupRegister(t);
	const before = projectDay(2);
	const on = projectDay(3);
	const after = projectDay(5);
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
