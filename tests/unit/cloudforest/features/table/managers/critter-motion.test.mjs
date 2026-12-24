// Cloud Forest cases for a critter's press: a press while its animation plays is ignored, and a press after it ends replays only that critter.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import {
	bindSoundCues,
	writeSoundCue,
} from "../../../../../../src/cloudforest/adapters/sound-cues.mjs";
import {
	bindCritterMotion,
	bindCritters,
} from "../../../../../../src/cloudforest/features/table/managers/critter-motion.mjs";

import { builtDocument } from "../../../../../fixtures/shared/built-document.mjs";

const DRAWING_WAS_HIDDEN_PATTERN = /The drawing was hidden/;

const critterTable = (test, { motion = true, soundOn = true } = {}) => {
	class DrawingAnimation {
		constructor() {
			const { promise, resolve, reject } = Promise.withResolvers();
			this.finished = promise;
			this.finish = resolve;
			this.cancel = reject;
		}
	}

	const drawingOf = (name, animatedPart) => {
		const critter = new EventTarget();
		const drawing = new EventTarget();
		const classes = new Set([`critter-${name}`]);
		let animation;
		critter.classList = {
			contains: (matchedName) => classes.has(matchedName),
			add(matchedName) {
				if (matchedName === "acting" && !classes.has(matchedName) && motion)
					animation = new DrawingAnimation();
				classes.add(matchedName);
			},
			remove: (matchedName) => classes.delete(matchedName),
		};
		drawing.getAnimations = () =>
			classes.has("acting") && animation ? [animation] : [];
		return { critter, drawing, animatedPart, animation: () => animation };
	};

	const drawings = {
		hedgehog: drawingOf("hedgehog", ".hedgehog-ball"),
		mushroom: drawingOf("mushroom", ".critter-body"),
		owl: drawingOf("owl", ".critter-body"),
	};
	const sounds = [];
	let spoken = 0;
	const table = {};
	const critters = Object.values(drawings);
	const sound = builtDocument(
		'<button class="fam-sound">Sound</button>',
	).querySelector(".fam-sound");
	const page = Object.assign(new EventTarget(), {
		documentElement: {},
		getElementById: () => table,
		querySelector: (selector) => (selector === ".fam-sound" ? sound : null),
		querySelectorAll: () => [],
	});
	table.querySelectorAll = (selector) => {
		assert.equal(selector, ".critter");
		return critters.map(({ critter }) => critter);
	};
	for (const { critter, drawing, animatedPart } of critters) {
		critter.querySelector = (selector) =>
			selector === animatedPart ? drawing : null;
	}
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "window"));
	test.after(() => Reflect.deleteProperty(globalThis, "CSSAnimation"));
	globalThis.document = page;
	globalThis.CSSAnimation = DrawingAnimation;
	globalThis.window = {
		addEventListener: () => undefined,
		CTales: {
			forestSound: {
				isOn: () => soundOn,
				play: (name) => sounds.push(name),
			},
		},
	};
	startBoardPage({ params: {} });
	bindSoundCues();
	bindCritterMotion({
		showTableSpeech: () => {
			spoken++;
			writeSoundCue("critter");
		},
	});
	bindCritters();
	return {
		sounds,
		spoken: () => spoken,
		press: (name) => drawings[name].critter.dispatchEvent(new Event("click")),
		animation: (name) => drawings[name].animation(),
		isMoving: (name) => drawings[name].critter.classList.contains("acting"),
		async finish(name) {
			drawings[name].animation().finish();
			drawings[name].drawing.dispatchEvent(new Event("animationend"));
		},
		async cancel(name) {
			const animation = drawings[name].animation();
			animation.cancel(new Error("The drawing was hidden"));
			drawings[name].drawing.dispatchEvent(new Event("animationcancel"));
			await assert.rejects(
				animation.finished,
				new RegExp(DRAWING_WAS_HIDDEN_PATTERN),
			);
		},
	};
};

describe("Forest critter presses", () => {
	for (const critter of ["hedgehog", "mushroom", "owl"]) {
		it(`a second ${critter} press leaves its animation and sound alone until it finishes`, async (test) => {
			const table = critterTable(test);
			table.press(critter);
			const first = table.animation(critter);
			assert.ok(first);
			table.press(critter);
			assert.equal(table.animation(critter), first);
			assert.deepEqual(table.sounds, ["critter"]);
			await table.finish(critter);
			assert.equal(table.isMoving(critter), false);
			table.press(critter);
			assert.equal(table.isMoving(critter), true);
			assert.notEqual(table.animation(critter), first);
			assert.deepEqual(table.sounds, ["critter", "critter"]);
		});
	}

	it("a mushroom can move while the hedgehog is still curling", (test) => {
		const table = critterTable(test, { soundOn: false });
		table.press("hedgehog");
		const curl = table.animation("hedgehog");
		assert.ok(curl);
		table.press("mushroom");
		assert.ok(table.animation("mushroom"));
		assert.equal(table.animation("hedgehog"), curl);
		assert.equal(table.isMoving("owl"), false);
		assert.deepEqual(table.sounds, []);
	});

	it("only clicking the owl repeats its speech once per showing", async (test) => {
		const table = critterTable(test);
		table.press("hedgehog");
		table.press("mushroom");
		assert.equal(table.spoken(), 0);
		table.press("owl");
		table.press("owl");
		assert.equal(table.spoken(), 1);
		await table.finish("owl");
		table.press("owl");
		assert.equal(table.spoken(), 2);
	});

	it("a cancelled movement releases the critter for another press", async (test) => {
		const table = critterTable(test);
		table.press("mushroom");
		const first = table.animation("mushroom");
		assert.ok(first);
		await table.cancel("mushroom");
		assert.equal(table.isMoving("mushroom"), false);
		table.press("mushroom");
		assert.notEqual(table.animation("mushroom"), first);
	});

	it("a press with motion disabled leaves the critter ready for the next press", (test) => {
		const table = critterTable(test, { motion: false });
		table.press("mushroom");
		assert.equal(table.isMoving("mushroom"), false);
		table.press("mushroom");
		assert.deepEqual(table.sounds, ["critter", "critter"]);
	});
});
