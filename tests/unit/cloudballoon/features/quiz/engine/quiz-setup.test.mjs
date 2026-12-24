import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildQuizPreference,
	selectQuizLength,
} from "../../../../../../src/cloudballoon/features/quiz/engine/quiz-setup.mjs";

const UNAVAILABLE_LENGTH_PATTERN = /Unavailable length 45/;

const UNAVAILABLE_LENGTH_EXPRESSION = /Unavailable length 40/;

it("settles an equally near retired length on the earlier offer and applies only an available selection", () => {
	const rules = { length: [20, 40, 60], time: { chosen: 120 } };
	const initial = buildQuizPreference(rules, 30);
	assert.deepEqual(initial, { length: 20, seconds: 120 });
	assert.throws(
		() =>
			selectQuizLength({ preference: initial, total: 39, length: 40, rules }),
		new RegExp(UNAVAILABLE_LENGTH_EXPRESSION),
	);
	assert.throws(
		() =>
			selectQuizLength({ preference: initial, total: 45, length: 45, rules }),
		new RegExp(UNAVAILABLE_LENGTH_PATTERN),
	);
	assert.deepEqual(
		selectQuizLength({ preference: initial, total: 40, length: 40, rules }),
		{
			length: 40,
			seconds: 120,
		},
	);
	assert.equal(initial.length, 20);
});
