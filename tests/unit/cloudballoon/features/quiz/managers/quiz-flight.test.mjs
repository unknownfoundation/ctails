import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindQuizFlight,
	showCurrentScore,
	resolveReportFlightScreen,
} from "../../../../../../src/cloudballoon/features/quiz/managers/quiz-flight.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";
import { applySitting } from "../../../../../../src/cloudballoon/features/quiz/managers/sitting-state.mjs";

it("publishes only the scene projection and reads the report screen from the current sitting", (test) => {
	const question = { dataset: {} };
	const projections = [];
	supplyQuizDocument(test, {
		lists: { ".question-right": [question] },
		words: { "question.right": "{n} right" },
	});
	bindQuizFlight({ showFlightScore: (score) => projections.push(score) });
	const state = {
		phase: "question",
		height: 1,
		questions: [{ id: "one", services: [] }],
		results: { one: { outcome: "right", pickedIds: ["a"] } },
	};
	applySitting(state);
	assert.equal(resolveReportFlightScreen(), "ordinary");
	showCurrentScore();
	assert.deepEqual(projections, [{ height: 1, steps: 1, right: 1 }]);
	assert.equal(question.textContent, "1 right");
	applySitting({ ...state, phase: "report" });
	assert.equal(resolveReportFlightScreen(), "summit");
	applySitting({ ...state, phase: "report", results: {} });
	assert.equal(resolveReportFlightScreen(), "end");
});
