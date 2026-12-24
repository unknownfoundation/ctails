// moves between unequal faces by their centres.

import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { readPageInputs } from "../../../../../../src/cloudforest/build/page-inputs.mjs";
import { calculateFlightDisplacement } from "../../../../../../src/cloudforest/features/table/engine/flight-geometry.mjs";
import {
	bindTableMotion,
	startPileCardFlight,
	startSlotFlights,
	startTableMotionState,
} from "../../../../../../src/cloudforest/features/table/managers/table-motion.mjs";
import { dealFlights } from "../../../../../fixtures/cloudforest/deal-flights.mjs";
import { motionElement } from "../../../../../fixtures/cloudforest/motion-element.mjs";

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
	readPageInputs();

	const drawsFromDeck = "take";

	const playsFromHand = "play";

	const sampleDuration = 800;

	it("automatic and pressed draws use the deal’s card duration", async (test) => {
		const tokens = [],
			timings = [];
		dealFlights({
			testContext: test,
			hands: [{ id: "card" }],
			onFace: (_record, _frames, timing) => timings.push(timing),
			onToken: (token) => tokens.push(token),
			tokens: { "--dur-card-move": "800ms", "--dur-deal": "800ms" },
		});

		for (const kind of ["deal", "take"]) {
			tokens.length = 0;
			await startSlotFlights({ ids: ["card"], kind });
			assert.ok(tokens.includes("--dur-card-move"), kind);
			assert.equal(timings.at(-1).duration, sampleDuration);
		}
	});

	it("flight timing maps each flight kind to its own shared duration and easing", async (test) => {
		const face = motionElement(),
			surface = { querySelector: () => face };
		face.classList = { add: () => undefined, remove: () => undefined };
		face.getBoundingClientRect = () => ({
			left: 0,
			top: 0,
			width: 20,
			height: 30,
		});
		test.after(() => Reflect.deleteProperty(globalThis, "document"));
		test.after(() => Reflect.deleteProperty(globalThis, "getComputedStyle"));
		test.after(() => Reflect.deleteProperty(globalThis, "CSS"));
		globalThis.document = {
			documentElement: {},
			getElementById: () => surface,
		};
		globalThis.CSS = { escape: (value) => value };
		globalThis.getComputedStyle = () => ({
			getPropertyValue: (token) =>
				({
					"--dur-card-move": "800ms",
					"--easing-out": "ease-out",
					"--motion-preference": "full",
					"--lay-tilt": "0deg",
					"--arc-lift": "0px",
					"--settle-tilt": "0deg",
					"--lay-rise": "0px",
				})[token],
		});
		face.ownerDocument = { defaultView: globalThis };
		startBoardPage({ params: {} });
		bindTableMotion({ readReducedMotion: () => false });
		startTableMotionState();
		const origin = { left: 0, top: 0, width: 20, height: 30 };
		for (const kind of [drawsFromDeck, playsFromHand]) {
			const landed = startPileCardFlight({}, { kind, card: "card" }, origin);
			const animation = face.animations.at(-1);
			assert.deepEqual(animation.timing, {
				duration: sampleDuration,
				easing: "ease-out",
			});
			animation.finish();
			await landed;
		}
		await assert.rejects(
			startPileCardFlight({}, { kind: "unknown", card: "card" }, origin),
			new RegExp(UNKNOWN_CARD_FLIGHT_PATTERN),
		);
	});
}
