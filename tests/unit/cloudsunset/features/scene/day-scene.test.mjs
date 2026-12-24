import assert from "node:assert/strict";
import test from "node:test";
import { calculateDayScene } from "../../../../../src/cloudsunset/features/scene/day-scene.mjs";

test("an empty register keeps the sun down and the sky dark", () => {
	assert.deepEqual(calculateDayScene(0, 0, 0.5), {
		share: 0,
		rise: 0,
		night: 1,
	});
});

test("the square-root rise and night share agree at a quarter of the deadlines", () => {
	assert.deepEqual(calculateDayScene(1, 4, 0.5), {
		share: 0.25,
		rise: 0.5,
		night: 0.5,
	});
});

test("an entirely upcoming register keeps night off", () => {
	assert.deepEqual(calculateDayScene(4, 4, 0.5), {
		share: 1,
		rise: 1,
		night: 0,
	});
});
