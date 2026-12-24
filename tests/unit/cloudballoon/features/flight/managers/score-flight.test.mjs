import assert from "node:assert/strict";
import { it } from "node:test";
import { scoreFlight } from "../../../../../../src/cloudballoon/features/flight/flight.mjs";
import {
	bindScoreFlightEndings,
	isSunMoving,
	showInitialScore,
	showSunVerdict,
} from "../../../../../../src/cloudballoon/features/flight/managers/score-flight.mjs";
import { supplyQuizDocument } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("applies the supplied height and length to the scene and updates the right-count flag", (test) => {
	const style = new Map();
	const cleared = [];
	const world = {
		style: { setProperty: (...entry) => style.set(...entry) },
		classList: { remove: (...names) => cleared.push(...names) },
	};
	const flag = { dataset: {} };
	supplyQuizDocument(test, {
		nodes: { ".world": world, ".flag-number": flag },
		words: { "question.right": "{n} right" },
	});
	scoreFlight.showFlightScore({ height: 2.25, steps: 20, right: 7 });
	assert.deepEqual(
		[...style],
		[
			["--balloon-height", 2.25],
			["--steps", 20],
		],
	);
	assert.equal(flag.textContent, "7 right");
	showInitialScore();
	assert.equal(style.get("--balloon-height"), 0);
	assert.equal(style.get("--steps"), 20);
	assert.deepEqual(cleared, ["ending", "landing", "sun-right", "sun-wrong"]);
});

const flightScene = (test) => {
	const classes = new Set();
	const changes = [];
	const world = {
		style: { setProperty: () => undefined },
		classList: {
			add(...names) {
				changes.push(["add", ...names]);
				for (const name of names) classes.add(name);
			},
			remove(...names) {
				changes.push(["remove", ...names]);
				for (const name of names) classes.delete(name);
			},
		},
		getBoundingClientRect() {
			changes.push(["layout"]);
		},
	};
	const endings = new Map();
	const nodes = { ".world": world };
	for (const selector of [".rays", ".pass", ".flag-cloth", "main"]) {
		nodes[selector] = {
			addEventListener(type, listener) {
				assert.equal(type, "animationend");
				endings.set(selector, listener);
			},
		};
	}
	supplyQuizDocument(test, { nodes });
	bindScoreFlightEndings();
	test.after(showInitialScore);
	return {
		classes,
		changes,
		finish: (selector, animationName) =>
			endings.get(selector)({ animationName }),
	};
};

it("turns the right-answer rays off when their animation finishes", (test) => {
	const { classes, finish } = flightScene(test);
	showSunVerdict(true);
	assert.ok(classes.has("sun-right"));
	assert.equal(isSunMoving(), true);

	finish(".rays");

	assert.equal(classes.has("sun-right"), false);
	assert.equal(isSunMoving(), false);
});

it("keeps a wrong-answer animation running after a stale rays ending", (test) => {
	const { classes, finish } = flightScene(test);
	showSunVerdict(true);
	showSunVerdict(false);
	assert.ok(classes.has("sun-wrong"));

	finish(".rays");

	assert.ok(classes.has("sun-wrong"));
	assert.equal(isSunMoving(), true);
	finish(".pass");
	assert.equal(isSunMoving(), false);
});

it("restarts landing by clearing its class, reading layout and adding it again", (test) => {
	const { changes, classes } = flightScene(test);
	scoreFlight.showLanding();
	assert.ok(classes.has("landing"));
	changes.length = 0;

	scoreFlight.showLanding();

	assert.deepEqual(changes, [
		["remove", "landing"],
		["layout"],
		["add", "landing"],
	]);
});

it("clears landing at the end of the land animation only", (test) => {
	const { classes, finish } = flightScene(test);
	scoreFlight.showLanding();

	finish("main", "rise");
	assert.ok(classes.has("landing"));
	finish("main", "land");
	assert.equal(classes.has("landing"), false);
});

it("clears a begun ending when the manager clears it", (test) => {
	const { classes } = flightScene(test);
	scoreFlight.startEnding();
	assert.ok(classes.has("ending"));

	scoreFlight.stopEnding();

	assert.equal(classes.has("ending"), false);
});

it("clears the ending when the flag cloth finishes animating", (test) => {
	const { classes, finish } = flightScene(test);
	scoreFlight.startEnding();
	assert.ok(classes.has("ending"));

	finish(".flag-cloth");

	assert.equal(classes.has("ending"), false);
});
