import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { bindSoundCues } from "../../../../../../src/cloudforest/adapters/sound-cues.mjs";
import { buildCollectFaceMarkup } from "../../../../../../src/cloudforest/features/table/managers/collect-face-markup.mjs";
import { bindQuestionWindow } from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { startPileShuffleMotion } from "../../../../../../src/cloudforest/features/table/managers/start-pile-shuffle-motion.mjs";
import {
	bindTableMotion,
	startPileShuffle,
	startTableMotionState,
} from "../../../../../../src/cloudforest/features/table/managers/table-motion.mjs";
import { collectServices } from "../../../../../../src/cloudforest/features/table/managers/table-opening.mjs";
import { startMotionAnimation } from "../../../../../../src/shared/motion/motion.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";
import { motionElement } from "../../../../../fixtures/cloudforest/motion-element.mjs";
import { tableSceneFor } from "../../../../../fixtures/cloudforest/scene-fixture.mjs";

describe("The table shuffle", () => {
	let page, play, table, deck, nativeAnimations;
	beforeEach(async (test) => {
		({ page, play } = await active({ test, gameId: "collect" }));
		table = page.getElementById("table");
		deck = table.querySelector(".deck .stack");
		nativeAnimations = new Map();
		page.defaultView = globalThis;
		test.after(() => Reflect.deleteProperty(globalThis, "getComputedStyle"));
		const proto = Object.getPrototypeOf(table);
		test.mock.method(proto, "getBoundingClientRect", () => ({
			x: 0,
			y: 0,
			width: 80,
			height: 112,
		}));
		test.mock.method(proto, "animate", function (frames, timing) {
			const animation = motionElement().animate(frames, timing);
			if (!nativeAnimations.has(this)) nativeAnimations.set(this, []);
			nativeAnimations.get(this).push(animation);
			return animation;
		});
		test.mock.method(proto, "getAnimations", function () {
			return nativeAnimations.get(this) ?? [];
		});
		bindQuestionWindow({
			readTableScene: () => tableSceneFor(play.table),
			readSetupAreaName: String,
		});
	});
	it("the shuffle sounds both riffles and reveals the deck and count on the lay", async () => {
		const count = table.querySelector(".title .decks-left"),
			sounds = [];
		globalThis.getComputedStyle = () => ({
			getPropertyValue: (token) =>
				({
					"--duration-2": "200ms",
					"--duration-3": "320ms",
					"--duration-4": "600ms",
					"--duration-5": "900ms",
					"--motion-preference": "full",
				})[token] ?? "0deg",
		});
		globalThis.window.CTales.forestSound = {
			isOn: () => true,
			play: (name) => sounds.push(name),
		};
		bindSoundCues();
		bindTableMotion({
			readPreviousView: () => null,
			readReducedMotion: () => false,
		});
		startTableMotionState();
		const card = play.table.zones.deck[0];
		const done = startPileShuffle({ position: play.table, cards: [card] });
		const stage = table.querySelector(".shuffle-stage"),
			layers = stage.querySelectorAll(".shuffle-card");
		assert.deepEqual(
			layers.map((layer) => layer.dataset.card),
			[card],
		);
		assert.equal(count.getAnimations().length, 0);
		const reveal = deck
			.getAnimations()
			.find((animation) =>
				animation.frames.some((frame) => frame.visibility === "visible"),
			);
		assert.equal(reveal.timing.delay, 4160);
		assert.equal(reveal.timing.duration, 200);
		const beats = [];
		for (const cue of stage.getAnimations()) {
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
		for (const rows of nativeAnimations.values())
			for (const animation of rows) animation.finish();
		await done;
		assert.equal(table.querySelector(".shuffle-stage"), null);
	});

	it("reduced motion keeps the shuffle crossfade at fixed places and preserves its preview time", async () => {
		const animations = [],
			states = [],
			cues = [];
		globalThis.getComputedStyle = () => ({
			getPropertyValue: (token) =>
				({ "--motion-preference": "reduce", "--duration-3": "320ms" })[token] ??
				"0deg",
		});
		const done = startPileShuffleMotion(
			{ at: 160, position: play.table, cards: [play.table.zones.deck[0]] },
			{
				readPreviousView: () => null,
				shouldSkipCardFlight: () => true,
				startTrackedMotion: (element, frames, timing) => {
					const animation = startMotionAnimation({ element, frames, timing });
					animations.push(animation);
					states.push(animation.playState);
					return animation;
				},
				startMotionCue: (_element, cue, delay) => cues.push([cue, delay]),
				applyTableMotionFreeze: () => {
					for (const animation of animations) animation.pause();
				},
				readAnimations: () => animations,
				applyMovingCardFace: (container, place) => {
					container.innerHTML = buildCollectFaceMarkup(place, collectServices);
				},
			},
		);
		assert.ok(table.querySelector(".shuffle-stage"));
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
		assert.equal(table.querySelector(".shuffle-stage"), null);
		assert.ok(deck);
	});
});
