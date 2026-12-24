import { ALL_AREAS_SCOPE } from "../../../../../../src/cloudballoon/consts/quiz-vocabulary.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { countAvailableQuestions } from "../../../../../../src/cloudballoon/features/quiz/engine/quiz-availability.mjs";

it("sums the offered areas for All and reads only the selected area's questions for a single quiz", () => {
	const available = { storage: ["one"], compute: ["two", "three"] };
	const readIds = (id) => available[id];
	assert.equal(
		countAvailableQuestions("all", ["all", "storage", "compute"], readIds),
		3,
	);
	assert.equal(
		countAvailableQuestions("storage", ["all", "storage", "compute"], readIds),
		1,
	);
	assert.equal(countAvailableQuestions("all", ["all"], readIds), 0);
});

it("the all-areas scope keeps its addressable value", () => {
	assert.equal(ALL_AREAS_SCOPE, "all");
});
