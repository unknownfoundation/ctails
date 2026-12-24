import assert from "node:assert/strict";
import { it } from "node:test";
import { bindScoreFlightEndings } from "../../../../../../src/cloudballoon/features/flight/managers/score-flight.mjs";
import { bindSkyPress } from "../../../../../../src/cloudballoon/features/flight/managers/sky-press.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("reads the current report projection and only replays finished rays in the summit", (test) => {
	const classes = new Set();
	let screen = "end";
	let replays = 0;
	let animationState = "finished";
	const rays = {
		addEventListener: () => undefined,
		getAnimations: () => [
			{
				animationName: "rays-round",
				playState: animationState,
				play() {
					replays++;
				},
			},
		],
	};
	const world = {
		addEventListener: () => undefined,
		classList: {
			contains: (name) => classes.has(name),
			add: (name) => classes.add(name),
		},
	};
	const element = { addEventListener: () => undefined };
	const aero = {
		...element,
		getBoundingClientRect: () => ({ left: 20, right: 25, top: 20, bottom: 25 }),
	};
	const sun = {
		...element,
		getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }),
	};
	const document = supplyQuizDocument(test, {
		nodes: {
			".world": world,
			".flyer .aerostat": aero,
			".sun": sun,
			".rays": rays,
			".pass": element,
			".flag-cloth": element,
			main: element,
		},
	});
	document.addEventListener = (name, listener) => {
		document[name] = listener;
	};
	bindScoreFlightEndings();
	bindSkyPress(() => screen);
	const pressSun = (control = null) =>
		document.click({
			target: { closest: () => control },
			clientX: 5,
			clientY: 5,
		});
	pressSun();
	assert.deepEqual([...classes], []);
	screen = "summit";
	pressSun({});
	assert.equal(replays, 0);
	pressSun();
	assert.equal(replays, 1);
	animationState = "running";
	pressSun();
	assert.equal(replays, 1);
	assert.deepEqual([...classes], []);
	screen = "ordinary";
	pressSun();
	assert.deepEqual([...classes], ["sun-right"]);
});
