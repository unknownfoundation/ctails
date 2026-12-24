// starts an unmeasured pile flight at the visible centre of the table.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/pile-motion.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/flight-geometry.mjs";

it("starts an unmeasured pile flight at the visible centre of the table", () => {
	let plan;
	const open = runForestModules({
		paths: [
			"features/table/managers/pile-motion.mjs",
			"features/table/managers/flight-geometry.mjs",
		],
		source: "startLastCardQuestionMotion",
		sandbox: {
			table: { left: 10, top: -20, width: 200, height: 900 },
			questionWindow: { left: 20, top: 40, width: 100, height: 100 },
			findElement: () => null,
			readViewportHeight: () => 400,
			readPixels: () => 40,
			readToken: () => "0deg",
			gameData: { layout: { cardHeightShare: 1.5 } },
			startAnimation: ({ frames, durationToken: duration }) => {
				plan = [frames[0].transform, duration];
			},
		},
	});
	open(null);
	assert.deepEqual(plan, [
		"translate(40px,110px) scale(0.4) rotate(0deg)",
		"--last-card-question-time",
	]);
});
