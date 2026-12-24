// An active question receives Escape before the lifted-card or table handlers.

import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("routes Escape to Pause while the question is open", () => {
	let close;
	const sends = [];
	const initialize = runForestModules(
		["features/table/managers/card-presses.mjs"],
		"startCardPresses",
		{
			questionWindow: {},
			isQuestionShowing: () => true,
			pageDocument: {},
			bindPageLayerCloser: (handler) => {
				close = handler;
			},
			bindPageMainAction: () => {},
			writeOutsideCardPressListener() {},
			applyPlayIntent: (type) => sends.push(type),
		},
		{ skipInitializers: ["features/table/managers/card-presses.mjs"] },
	);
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
		const toggle = runForestModules(
			["features/table/managers/card-presses.mjs"],
			"applyTablePause",
			{
				playing: { table: { covers, endReason, phase } },
				table: { hidden },
				tablePauseButton: {},
				applyStoredTableFocus() {},
				applyPlayIntent: (type) => sent.push(type),
				startPlayingAgain: () => sent.push("resume"),
			},
			{ skipInitializers: ["features/table/managers/card-presses.mjs"] },
		);
		return [toggle(), [...sent]];
	};
	assert.deepEqual(run([]), [true, ["pause"]]);
	assert.deepEqual(run(["pause"]), [true, ["resume"]]);
	assert.deepEqual(run([], { phase: "suit" }), [false, []]);
	assert.deepEqual(run(["pause"], { phase: "suit" }), [true, ["resume"]]);
	assert.deepEqual(run([], { endReason: "empty-hand" }), [false, []]);
	assert.deepEqual(run([], { hidden: true }), [false, []]);
});
