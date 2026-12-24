import { it } from "node:test";
import assert from "node:assert/strict";
import { rules } from "../../../../../fixtures/cloudballoon/quiz-fixtures.mjs";
import {
	buildSittingOpening as buildOpening,
	applySittingInput as step,
} from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";
import {
	subject,
	orders,
	open,
	act,
} from "../../../../../fixtures/cloudballoon/sitting-fixture.mjs";

export const registerSittingResolutionCases = () => {
	it("Every resolution clamps height and corrections count once per original ID", async () => {
		const { buildSittingReport: report } = await import(
			"../../../../../../src/cloudballoon/features/quiz/engine/sitting-report.mjs"
		);
		let state = open(buildOpening, 4).state;
		const heights = [];
		for (const choice of ["a", "c", "c", "a"]) {
			state = act({
				currentStep: step,
				state,
				type: "pick",
				changes: { choice },
			}).state;
			heights.push(state.height);
			state = act({ currentStep: step, state, type: "next" }).state;
		}
		assert.deepEqual(heights, [0, 1, 2, 1]);
		assert.equal(report(state).right, 2);
		state = act({
			currentStep: step,
			state,
			type: "retry",
			changes: {
				choiceOrders: orders([state.questions[0], state.questions[3]]),
			},
		}).state;
		for (const choice of ["c", "a"]) {
			state = act({
				currentStep: step,
				state,
				type: "pick",
				changes: { choice },
			}).state;
			state = act({ currentStep: step, state, type: "next" }).state;
		}
		assert.equal(report(state).right, 3);
		assert.equal(report(state).n, 4);
		state = act({
			currentStep: step,
			state,
			type: "retry",
			changes: {
				choiceOrders: orders([state.questions[3]]),
			},
		}).state;
		state = act({
			currentStep: step,
			state,
			type: "pick",
			changes: { choice: "c" },
		}).state;
		assert.equal(report(state).right, 4);
		const largeStep = { ...rules, climb: { ...rules.climb, right: 9 } };
		assert.equal(
			act({
				currentStep: step,
				state: open(buildOpening, 1, { rules: largeStep }).state,
				type: "pick",
				changes: {
					choice: "c",
				},
			}).state.height,
			1,
		);
	});

	it("Stale tags leave the clock untouched and locked controls emit nothing", async () => {
		const s = open(buildOpening, 1).state;
		for (const stale of [{ sittingId: "x" }, { round: 2 }, { id: "q2" }]) {
			const result = act({
				currentStep: step,
				state: s,
				type: "tick",
				changes: { at: 999999, ...stale },
			});
			assert.equal(result.state, s);
			assert.deepEqual(result.events, []);
		}
		assert.deepEqual(
			act({
				currentStep: step,
				state: s,
				type: "pick",
				changes: { choice: "unknown", at: 1 },
			}).events,
			[],
		);
		assert.equal(
			act({
				currentStep: step,
				state: s,
				type: "pick",
				changes: { choice: "c", id: undefined, at: 99 },
			}).state,
			s,
		);
		assert.equal(
			act({
				currentStep: step,
				state: s,
				type: "visibility",
				changes: { id: "old", visible: false, at: 99 },
			}).state,
			s,
		);
		assert.equal(
			act({
				currentStep: step,
				state: s,
				type: "visibility",
				changes: { id: undefined, visible: false, at: 99 },
			}).state.visible,
			false,
		);
		const locked = act({
			currentStep: step,
			state: s,
			type: "pick",
			changes: { choice: "c" },
		}).state;
		for (const type of ["pick", "confirm", "tick"])
			assert.deepEqual(
				act({
					currentStep: step,
					state: locked,
					type,
					changes: { choice: "a", at: 999999 },
				}).events,
				[],
			);
		const end = act({ currentStep: step, state: locked, type: "next" }).state;
		assert.deepEqual(
			act({
				currentStep: step,
				state: end,
				type: "tick",
				changes: { at: 999999 },
			}).events,
			[],
		);
		const { buildQuestionControls: controls } = await subject();
		assert.equal(controls(end).required, 0);
	});
};
