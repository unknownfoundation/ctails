import assert from "node:assert/strict";
import { it } from "node:test";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
import { motionElement } from "../../../../../support/cloudforest/motion-element.mjs";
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
	const shuffle = runForestModules(
		["features/table/managers/table-motion.mjs"],
		"\nstartPileShuffle",
		{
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
					append() {},
					remove() {},
				}),
			paintPhysicalCard() {},
			readToken: () => "0deg",
		},
	);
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
