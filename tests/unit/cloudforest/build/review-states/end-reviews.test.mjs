// Only a four-seat review can describe a shared first among three players.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageSettings } from "../../../../../src/cloudforest/build/content/page-settings.mjs";
import { listEndOutcomes } from "../../../../../src/cloudforest/build/review-states/end-reviews.mjs";

readPageSettings();

it("adds a three-way first place only when four players took part", () => {
	assert.deepEqual(listEndOutcomes(3), [
		"one-winner",
		"two-share-first",
		"two-share-second",
		"all-share-first",
	]);
	assert.deepEqual(listEndOutcomes(4), [
		"one-winner",
		"two-share-first",
		"two-share-second",
		"three-share-first",
		"all-share-first",
	]);
});
