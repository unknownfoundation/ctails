// The catalogue's playing star never starts its motion a second time.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/setup/managers/entrance.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("leaves a twinkling logo alone and starts a quiet logo", () => {
	const quiet = {};
	const moving = {};
	const starts = [];
	const twinkle = runForestModules({
		paths: ["features/setup/managers/entrance.mjs"],
		source: "startLogoPressTwinkle",
		sandbox: {
			findElement: () => null,
			isTwinkling: (logo) => logo === moving,
			startLogoTwinkle: (logo) => starts.push(logo),
		},
	});
	twinkle(moving);
	twinkle(quiet);
	assert.deepEqual(starts, [quiet]);
});
