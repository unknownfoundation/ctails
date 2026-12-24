import assert from "node:assert/strict";
import { it } from "node:test";
import {
	initializeQuizPreference,
	selectQuizLength,
} from "../../../../../../src/cloudballoon/features/quiz/engine/quiz-setup.mjs";

it("settles an equally near retired length on the earlier offer and applies only an available selection", () => {
	const rules = { length: [20, 40, 60], time: { chosen: 120 } };
	const initial = initializeQuizPreference(rules, 30);
	assert.deepEqual(initial, { length: 20, seconds: 120 });
	assert.throws(
		() => selectQuizLength(initial, 39, 40, rules),
		/Unavailable length 40/,
	);
	assert.throws(
		() => selectQuizLength(initial, 45, 45, rules),
		/Unavailable length 45/,
	);
	assert.deepEqual(selectQuizLength(initial, 40, 40, rules), {
		length: 40,
		seconds: 120,
	});
	assert.equal(initial.length, 20);
});
