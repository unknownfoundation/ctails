import { it } from "node:test";
import assert from "node:assert/strict";
import { question } from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import {
	buildSittingOpening as buildOpening,
	applySittingInput as step,
} from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";
import {
	subject,
	orders,
	open,
	act,
	types,
	pairedSitting,
} from "../../../../../fixtures/cloudballoon/sitting-fixture.mjs";

export const registerSittingChoiceCases = ({
	timePattern: caseTimePattern,
	choiceOrderPattern: caseChoiceOrderPattern,
	distinctQuestionsPattern: caseDistinctQuestionsPattern,
}) => {
	it("Start opens a complete distinct draw with the supplied choice orders", async () => {
		const result = open(buildOpening, 2);
		assert.deepEqual(result.events, [
			{
				type: "started",
				scope: "A",
				n: 2,
				ids: ["q0", "q1"],
				durationMs: 30000,
			},
			{
				type: "questionOpened",
				id: "q0",
				position: 1,
				roundLength: 2,
				choiceOrder: ["a", "b", "c"],
			},
		]);
		assert.equal(result.state.index, 0);
		assert.equal(result.state.height, 0);
		const { applySittingInput: _step } = await subject();
		const twenty = open(buildOpening, 20, { seconds: 120 });
		assert.equal(twenty.events[0].durationMs, 120000);
		assert.throws(
			() => open(buildOpening, 1, { seconds: 15 }),
			new RegExp(caseTimePattern),
		);
		const { readSittingDuration } = await subject();
		assert.equal(readSittingDuration(result.state), 30000);
		assert.equal(result.state.round, 1);
		assert.ok(Object.isFrozen(result.state.questions[0].choices[0]));
		const { buildSittingReport: report } = await import(
			"../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
		);
		const reserved = question("constructor");
		assert.deepEqual(
			report(
				open(buildOpening, 1, {
					questions: [reserved],
					choiceOrders: orders([reserved]),
				}).state,
			).missed,
			[],
		);
		const q = question("q");
		for (const choiceOrders of [
			{},
			{ q: "abc" },
			{ q: ["a", "b"] },
			{ q: ["a", "b", "c", "a"] },
			{ q: ["a", "a", "c"] },
			{ q: ["a", "b", "x"] },
		]) {
			assert.throws(
				() => open(buildOpening, 1, { questions: [q], choiceOrders }),
				new RegExp(caseChoiceOrderPattern),
			);
		}
		for (const questions of [[], [q, q]])
			assert.throws(
				() => open(buildOpening, 1, { questions }),
				new RegExp(caseDistinctQuestionsPattern),
			);
	});

	it("Picking one confirms immediately by ID and moves height once", () => {
		for (const [choice, right] of [
			["c", true],
			["a", false],
		]) {
			const result = act({
				currentStep: step,
				state: open(buildOpening, 1).state,
				type: "pick",
				changes: {
					choice,
				},
			});
			assert.deepEqual(result.events, [
				{ type: "answered", area: "A", id: "q0", pickedIds: [choice], right },
				{
					type: "verdict",
					id: "q0",
					outcome: right ? "right" : "wrong",
					correctIds: ["c"],
					pickedIds: [choice],
					height: right ? 1 : 0,
				},
			]);
		}
	});

	it("Two picks toggle in order and Confirm requires exactly the right set", async () => {
		const { step: currentStep, begin } = await pairedSitting();
		const pick = (s, choice) =>
			act({ currentStep, state: s, type: "pick", changes: { choice } });
		let state = pick(begin(), "b").state;
		assert.deepEqual(pick(state, "b").state.picks, []);
		assert.deepEqual(types(act({ currentStep, state, type: "confirm" })), []);
		state = pick(state, "a").state;
		assert.deepEqual(pick(state, "c").state.picks, ["b", "a"]);
		assert.deepEqual(types(pick(state, "c")), []);
		assert.deepEqual(
			act({ currentStep, state, type: "confirm" }).state.results.two.outcome,
			"wrong",
		);
		const one = pick(state, "b");
		assert.deepEqual(one.events, [
			{ type: "picksChanged", id: "two", orderedPicks: ["a"], required: 2 },
		]);
		assert.deepEqual(
			act({ currentStep, state: pick(one.state, "c").state, type: "confirm" })
				.state.results.two.outcome,
			"right",
		);
		assert.deepEqual(
			act({
				currentStep,
				state: pick(pick(begin(), "c").state, "a").state,
				type: "confirm",
			}).state.results.two.outcome,
			"right",
		);
	});
};
