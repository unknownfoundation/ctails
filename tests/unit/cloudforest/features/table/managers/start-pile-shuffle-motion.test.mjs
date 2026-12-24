import assert from "node:assert/strict";
import { it } from "node:test";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import { motionElement } from "../../../../../fixtures/cloudforest/motion-element.mjs";
import { startMotionAnimation } from "../../../../../../src/shared/motion/motion.mjs";
import {
	FRONT_STACK,
	PILE_STACK,
} from "../../../../../../src/cloudforest/features/table/consts/table-markup.mjs";
import "../../../../../../src/cloudforest/features/table/managers/start-pile-shuffle-motion.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-motion.mjs";

it("the shuffle sounds both riffles and reveals the deck and count on the lay", async () => {
	const deck = motionElement(),
		count = motionElement(),
		pile = motionElement(),
		sounds = [];
	const shuffle = runForestModules({
		paths: ["features/table/managers/table-motion.mjs"],
		source: "\nstartPileShuffle",
		sandbox: {
			table: motionElement(),
			previousView: null,
			window: { matchMedia: () => ({ matches: false }) },
			DECKS_LEFT: ".count",
			soundOn: true,
			SOUND_KNOCK: "knock",
			play: (name) => sounds.push(name),
			findElement: (selector) =>
				({ [FRONT_STACK]: deck, ".count": count, [PILE_STACK]: pile })[
					selector
				],
			readMilliseconds: (key) =>
				({
					"--duration-2": 200,
					"--duration-3": 320,
					"--duration-4": 600,
					"--duration-5": 900,
				})[key],
			buildTableElement: () =>
				Object.assign(motionElement(), {
					dataset: {},
					append: () => undefined,
					remove: () => undefined,
				}),
			paintPhysicalCard: () => undefined,
			readToken: () => "0deg",
		},
	});
	const layers = [];
	let stage;
	deck.after = (element) => {
		stage = element;
		stage.prepend = (layer) => layers.push(layer);
	};
	const done = shuffle({
		position: { zones: { deck: ["card"] }, cardPlaces: { card: {} } },
	});
	assert.deepEqual(
		layers.map((layer) => layer.dataset.card),
		["card"],
	);
	assert.equal(count.animations.length, 0);
	{
		const reveal = deck.animations.find((a) =>
			a.frames.some((frame) => frame.visibility === "visible"),
		);
		assert.equal(reveal.timing.delay, 4160);
		assert.equal(reveal.timing.duration, 200);
	}
	const beats = [];
	for (const cue of stage.animations) {
		cue.finish();
		await Promise.resolve();
		beats.push([cue.timing.duration, sounds.at(-1)]);
	}
	assert.deepEqual(beats, [
		[900, "flip"],
		[1220, "riffle"],
		[2140, "riffle"],
		[3060, "knock"],
		[4160, "deal"],
		[4360, "count"],
	]);
	// The card's own landing completes the shuffle after the timed cues.
	for (const el of layers)
		for (const animation of el.animations) animation.finish();
	await done;
});

it("reduced motion keeps the shuffle crossfade at fixed places and preserves its preview time", async () => {
	const made = [];
	const cues = [];
	const animations = [];
	const states = [];
	const badge = motionElement();
	const deck = motionElement();
	deck.querySelector = () => badge;
	deck.after = (stage) => made.push(stage);
	const view = {
		document: { documentElement: {} },
		getComputedStyle: () => ({ getPropertyValue: () => "reduce" }),
	};
	const shuffle = runForestModules({
		paths: ["features/table/managers/start-pile-shuffle-motion.mjs"],
		source: "startPileShuffleMotion",
		sandbox: {
			table: motionElement(),
			findElement: () => deck,
			readMilliseconds: () => 320,
			buildTableElement: () =>
				Object.assign(motionElement(), {
					dataset: {},
					prepend: () => undefined,
					append: () => undefined,
					remove: () => undefined,
				}),
			readToken: () => "0deg",
		},
	});
	const done = shuffle(
		{
			at: 160,
			position: { zones: { deck: ["card"] }, cardPlaces: { card: {} } },
		},
		{
			readPreviousView: () => null,
			shouldSkipCardFlight: () => true,
			startTrackedMotion: (element, frames, timing) => {
				const animation = startMotionAnimation({
					element,
					frames,
					timing,
					view,
				});
				animations.push(animation);
				states.push(animation.playState);
				return animation;
			},
			startMotionCue: (_element, cue, delay) => cues.push([cue, delay]),
			applyTableMotionFreeze: () => {
				for (const animation of animations) animation.pause();
			},
			readAnimations: () => animations,
			applyMovingCardFace: () => undefined,
		},
	);
	assert.equal(made.length, 1);
	assert.equal(animations.length, 4);
	assert.deepEqual(states, ["running", "running", "running", "running"]);
	for (const animation of animations) {
		assert.equal(animation.timing.duration, 320);
		assert.equal(animation.currentTime, 160);
	}
	const [from, to] = animations[1].frames;
	assert.equal(from.transform, to.transform);
	assert.equal(from.opacity, 1);
	assert.equal(to.opacity, 0);
	assert.deepEqual(cues, [["count", 320]]);
	for (const animation of animations) animation.finish();
	await done;
});
