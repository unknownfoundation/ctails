import assert from "node:assert/strict";
import { it } from "node:test";
import {
	applyQuizParts,
	readActiveQuizParts,
	readServicesInPlay,
	withdrawQuizParts,
} from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";

it("withdraws the active request while retaining the last visible services in insertion order", () => {
	const parts = [
		{ id: "storage", services: { first: "First", updated: "Old" } },
		{ id: "compute", services: { updated: "New" } },
	];
	applyQuizParts(parts);
	assert.equal(readActiveQuizParts(), parts);
	assert.deepEqual(readServicesInPlay(), { first: "First", updated: "New" });
	withdrawQuizParts();
	assert.deepEqual(readActiveQuizParts(), []);
	assert.deepEqual(readServicesInPlay(), { first: "First", updated: "New" });
	applyQuizParts([{ services: { latest: "Latest" } }]);
	assert.deepEqual(readServicesInPlay(), { latest: "Latest" });
});
