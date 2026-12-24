// Cloud Forest cases for a creature's press: a press while its animation plays is ignored, and a press after it ends replays only that creature.
import { resolveSourceUrl } from "../../../../../../scripts/shared/testing/roots.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../../../../src/cloudforest/features/table/managers/creature-motion.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const DRAWING_WAS_HIDDEN_PATTERN = /The drawing was hidden/;

function creatureTable({ motion = true, soundOn = true } = {}) {
	class DrawingAnimation {
		constructor() {
			const { promise, resolve, reject } = Promise.withResolvers();
			this.finished = promise;
			this.finish = resolve;
			this.cancel = reject;
		}
	}

	function drawingOf(name, animatedPart) {
		const creature = new EventTarget();
		const drawing = new EventTarget();
		const classes = new Set([`creature-${name}`]);
		let animation;
		creature.classList = {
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
		return { creature, drawing, animatedPart, animation: () => animation };
	}

	const drawings = {
		hedgehog: drawingOf("hedgehog", ".hedgehog-ball"),
		mushroom: drawingOf("mushroom", ".creature-body"),
		owl: drawingOf("owl", ".creature-body"),
	};
	const sounds = [];
	let spoken = 0;
	const table = {};
	const creatures = Object.values(drawings);
	runForestModules({
		paths: [
			resolveSourceUrl(
				"src/cloudforest/features/table/managers/creature-motion.mjs",
			),
		],
		source: "\nbindCreatures();",
		sandbox: {
			table,
			playing: null,
			GAME: { ladder: "ladder" },
			soundOn,
			bindPageLayerCloser: () => undefined,
			bindPageMainAction: () => undefined,
			pageDocument: new EventTarget(),
			CREATURE_SELECTOR: ".critter",
			CSSAnimation: DrawingAnimation,
			selectElements(selector, root) {
				assert.equal(selector, ".critter");
				assert.equal(root, table);
				return creatures.map(({ creature }) => creature);
			},
			findElement(selector, creature) {
				return creatures.find(
					(row) => row.creature === creature && row.animatedPart === selector,
				)?.drawing;
			},
			play: (sound) => sounds.push(sound),
			showTableSpeech: () => {
				spoken++;
				if (soundOn) sounds.push("critter");
			},
		},
	});
	return {
		sounds,
		spoken: () => spoken,
		press: (name) => drawings[name].creature.dispatchEvent(new Event("click")),
		animation: (name) => drawings[name].animation(),
		isMoving: (name) => drawings[name].creature.classList.contains("acting"),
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
}

describe("Forest creature presses", () => {
	for (const creature of ["hedgehog", "mushroom", "owl"]) {
		it(`a second ${creature} press leaves its animation and sound alone until it finishes`, async () => {
			const table = creatureTable();
			table.press(creature);
			const first = table.animation(creature);
			assert.ok(first);
			table.press(creature);
			assert.equal(table.animation(creature), first);
			assert.deepEqual(table.sounds, ["critter"]);
			await table.finish(creature);
			assert.equal(table.isMoving(creature), false);
			table.press(creature);
			assert.equal(table.isMoving(creature), true);
			assert.notEqual(table.animation(creature), first);
			assert.deepEqual(table.sounds, ["critter", "critter"]);
		});
	}

	it("a mushroom can move while the hedgehog is still curling", () => {
		const table = creatureTable({ soundOn: false });
		table.press("hedgehog");
		const curl = table.animation("hedgehog");
		assert.ok(curl);
		table.press("mushroom");
		assert.ok(table.animation("mushroom"));
		assert.equal(table.animation("hedgehog"), curl);
		assert.equal(table.isMoving("owl"), false);
		assert.deepEqual(table.sounds, []);
	});

	it("only clicking the owl repeats its speech once per showing", async () => {
		const table = creatureTable();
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

	it("a cancelled movement releases the creature for another press", async () => {
		const table = creatureTable();
		table.press("mushroom");
		const first = table.animation("mushroom");
		assert.ok(first);
		await table.cancel("mushroom");
		assert.equal(table.isMoving("mushroom"), false);
		table.press("mushroom");
		assert.notEqual(table.animation("mushroom"), first);
	});

	it("a press with motion disabled leaves the creature ready for the next press", () => {
		const table = creatureTable({ motion: false });
		table.press("mushroom");
		assert.equal(table.isMoving("mushroom"), false);
		table.press("mushroom");
		assert.deepEqual(table.sounds, ["critter", "critter"]);
	});
});
