import { it } from "node:test";
import assert from "node:assert/strict";
import {
	buildSittingOpening as buildOpening,
	applySittingInput as step,
} from "../../../../../../src/cloudballoon/features/quiz/engine/sitting.mjs";
import {
	open,
	act,
	types,
	pairedSitting,
} from "../../../../../fixtures/cloudballoon/sitting-fixture.mjs";

export const registerSittingExpiryCases = () => {
	it("Confirmed Leave after expiry follows the late verdict to its destination", () => {
		for (const at of [30000, 300001]) {
			const result = act({
				currentStep: step,
				state: open(buildOpening, 1).state,
				type: "leave",
				changes: {
					destination: "home",
					at,
				},
			});
			assert.deepEqual(types(result), [
				"timeSignal",
				"timeUp",
				"verdict",
				"left",
			]);
			assert.equal(result.events[2].outcome, "late");
			assert.deepEqual(result.events[3], { type: "left", destination: "home" });
			assert.equal(result.state, null);
		}
	});

	it("Expiry beats full or provisional picks at the deadline and emits one horn cue", async () => {
		const { step: currentStep, begin } = await pairedSitting();
		const first = act({
			currentStep,
			state: begin(),
			type: "pick",
			changes: { choice: "c" },
		}).state;
		const full = act({
			currentStep,
			state: first,
			type: "pick",
			changes: { choice: "a" },
		}).state;
		assert.equal(
			act({
				currentStep,
				state: full,
				type: "confirm",
				changes: { at: 29999.99 },
			}).state.results.two.outcome,
			"right",
		);
		assert.equal(
			act({
				currentStep,
				state: first,
				type: "visibility",
				changes: { visible: false, at: 30000 },
			}).state.visible,
			false,
		);
		assert.equal(
			act({ currentStep, state: first, type: "tick", changes: { at: 30000 } })
				.state.visible,
			true,
		);
		for (const state of [first, full]) {
			const result = act({
				currentStep,
				state,
				type: "confirm",
				changes: { at: 30000 },
			});
			assert.deepEqual(types(result), ["timeSignal", "timeUp", "verdict"]);
			assert.deepEqual(result.state.results.two, {
				outcome: "late",
				pickedIds: [],
			});
			assert.deepEqual(result.state.picks, []);
			assert.deepEqual(
				act({
					currentStep,
					state: result.state,
					type: "tick",
					changes: { at: 300001 },
				}).events,
				[],
			);
		}
	});
};
