import assert from "node:assert/strict";
import { it } from "node:test";
import {
	calculateBurnLift,
	calculateFallShare,
	isAboveVisibleEdge,
} from "../../../../../src/cloudballoon/features/flight/burner-lift.mjs";

it("raises the aerostat from its current height with growth for consecutive burns", () => {
	assert.equal(
		calculateBurnLift({
			from: 0,
			height: 50,
			step: 0.2,
			streak: 0,
			growth: 0.25,
		}),
		10,
	);
	assert.equal(
		calculateBurnLift({
			from: 10,
			height: 50,
			step: 0.2,
			streak: 1,
			growth: 0.25,
		}),
		22.5,
	);
});

it("bounds the return duration share at one and the supplied maximum", () => {
	assert.equal(calculateFallShare(0.45, 3.5), 1);
	assert.equal(calculateFallShare(2.5, 3.5), 2.5);
	assert.equal(calculateFallShare(4, 3.5), 3.5);
});

it("treats the viewport or clipping sky edge as the visible upper bound", () => {
	assert.equal(isAboveVisibleEdge(-1, -30), true);
	assert.equal(isAboveVisibleEdge(0, -30), false);
	assert.equal(isAboveVisibleEdge(23, 30), true);
	assert.equal(isAboveVisibleEdge(30, 30), false);
});
