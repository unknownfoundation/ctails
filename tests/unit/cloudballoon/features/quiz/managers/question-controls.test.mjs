import assert from "node:assert/strict";
import { it } from "node:test";
import { buildActiveQuestionView } from "../../../../../../src/cloudballoon/features/quiz/managers/question-controls.mjs";
import { supplyQuizDocument } from "../../../../../support/cloudballoon/browser-values.mjs";
import {
	question,
	rules,
} from "../../../../../support/cloudballoon/fixtures.mjs";
import { applySitting } from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";
import { buildSittingOpening } from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";

it("uses the chosen order and correct pick count from the current sitting", (test) => {
	const fixture = question("one");
	fixture.choices[0].is_right = true;
	supplyQuizDocument(test, { words: { "question.pickCount": "Pick {n}" } });
	applySitting(
		buildSittingOpening({
			questions: [fixture],
			scope: "storage",
			at: 0,
			rules,
			sittingId: "test",
			signalAt: () => undefined,
			choiceOrders: { one: ["c", "a", "b"] },
		}).state,
	);
	const view = buildActiveQuestionView(fixture);
	assert.equal(view.groupRole, "group");
	assert.match(view.pickCount, /Pick 2/);
	assert.deepEqual(
		[...view.choices.matchAll(/data-choice="([^"]+)"/g)].map(
			(match) => match[1],
		),
		["c", "a", "b"],
	);
});
