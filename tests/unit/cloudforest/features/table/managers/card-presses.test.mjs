// An active question receives Escape before the lifted-card or table handlers.

import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("routes Escape to Pause while the question is open", () => {
	let close;
	const sends = [];
	const initialize = runForestModules({
		paths: ["features/table/managers/card-presses.mjs"],
		source: "startCardPresses",
		sandbox: {
			questionWindow: {},
			isQuestionShowing: () => true,
			pageDocument: {},
			bindPageLayerCloser: (handler) => {
				close = handler;
			},
			bindPageMainAction: () => undefined,
			bindOutsideCardPressListener: () => undefined,
			applyPlayIntent: (type) => sends.push(type),
		},
		options: { skipInitializers: ["features/table/managers/card-presses.mjs"] },
	});
	initialize(() => null);
	assert.equal(close(), true);
	assert.deepEqual(sends, ["pause"]);
});

it("Escape with nothing open over the table pauses it and from the pause plays on; another window keeps Escape", () => {
	const sent = [];
	const run = (
		covers,
		{ endReason = null, hidden = false, phase = "choose" } = {},
	) => {
		sent.length = 0;
		const toggle = runForestModules({
			paths: ["features/table/managers/card-presses.mjs"],
			source: "applyTablePause",
			sandbox: {
				playing: { table: { covers, endReason, phase } },
				table: { hidden },
				tablePauseButton: {},
				applyStoredTableFocus: () => undefined,
				applyPlayIntent: (type) => sent.push(type),
				startPlayingAgain: () => sent.push("resume"),
			},
			options: {
				skipInitializers: ["features/table/managers/card-presses.mjs"],
			},
		});
		return [toggle(), [...sent]];
	};
	assert.deepEqual(run([]), [true, ["pause"]]);
	assert.deepEqual(run(["pause"]), [true, ["resume"]]);
	assert.deepEqual(run([], { phase: "suit" }), [false, []]);
	assert.deepEqual(run(["pause"], { phase: "suit" }), [true, ["resume"]]);
	assert.deepEqual(run([], { endReason: "empty-hand" }), [false, []]);
	assert.deepEqual(run([], { hidden: true }), [false, []]);
});
