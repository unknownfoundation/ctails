// moves between unequal faces by their centres.

import assert from "node:assert/strict";
import { it } from "node:test";
import { calculateFlightDisplacement } from "../../../../../../src/cloudforest/features/table/managers/flight-geometry.mjs";
import { startPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-motion.mjs";

const UNKNOWN_CARD_FLIGHT_PATTERN = /Unknown card flight/;

it("moves between unequal faces by their centres", () => {
	const origin = { left: 10, top: 20, width: 60, height: 90 };
	const destination = { left: 30, top: 40, width: 20, height: 30 };
	assert.deepEqual(calculateFlightDisplacement(origin, destination), {
		x: 0,
		y: 10,
		scale: 3,
	});
});

{
	startPageInputs();

	const drawsFromDeck = "take";

	const playsFromHand = "play";

	const sampleDuration = 800;

	it("automatic and pressed draws use the deal’s card duration", () => {
		const timing = runForestModules({
			paths: ["features/table/managers/table-motion.mjs"],
			source: "\nreadFlightTiming",
			sandbox: {
				readMilliseconds: (token) => token,
				readToken: (token) => token,
			},
		});
		for (const kind of ["deal", "take"])
			assert.equal(timing(kind).duration, "--dur-card-move");
	});

	it("flight timing maps each flight kind to its own shared duration and easing", () => {
		const readTiming = runForestModules({
			paths: ["features/table/managers/table-motion.mjs"],
			source: "\nreadFlightTiming",
			sandbox: {
				readMilliseconds: (token) =>
					token === "--dur-card-move" ? sampleDuration : 0,
				readToken: (token) => token,
			},
		});
		assert.deepEqual(
			{ ...readTiming(drawsFromDeck) },
			{ duration: sampleDuration, easing: "--easing-out" },
		);
		assert.equal(readTiming(playsFromHand).easing, "--easing-out");
		assert.throws(
			() => readTiming("unknown"),
			new RegExp(UNKNOWN_CARD_FLIGHT_PATTERN),
		);
	});
}
