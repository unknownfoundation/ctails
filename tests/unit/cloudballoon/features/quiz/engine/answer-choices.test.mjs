import assert from "node:assert/strict";
import { it } from "node:test";
import { selectCorrectChoices } from "../../../../../../src/cloudballoon/features/quiz/engine/answer-choices.mjs";

it("keeps all and only the correct choices in delivered order", () => {
	const choices = [
		{ id: "last", is_right: true },
		{ id: "miss", is_right: false },
		{ id: "first", is_right: true },
	];
	assert.deepEqual(selectCorrectChoices({ choices }), [choices[0], choices[2]]);
	assert.deepEqual(selectCorrectChoices({ choices: [] }), []);
});
