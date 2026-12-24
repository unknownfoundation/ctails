// Only a four-seat review can describe a shared first among three players.
import assert from "node:assert/strict";
import { it } from "node:test";
import { listEndOutcomes } from "../../../../../src/cloudforest/build/review-states/end-reviews.mjs";

it("adds a three-way first place only when four players took part", () => {
	assert.deepEqual(listEndOutcomes(3), [
		"one",
		"shared-first-2",
		"shared-second",
		"all-tied",
	]);
	assert.deepEqual(listEndOutcomes(4), [
		"one",
		"shared-first-2",
		"shared-second",
		"shared-first-3",
		"all-tied",
	]);
});
