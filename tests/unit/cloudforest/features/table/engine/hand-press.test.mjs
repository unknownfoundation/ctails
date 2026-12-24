// Cloud Forest cases for touch legality.
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";
// The VM probes exercise these modules with browser doubles.
import "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";
import "../../../../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveHandPress } from "../../../../../../src/cloudforest/features/table/engine/hand-press.mjs";

describe("Hand cards on touch screens", () => {
	it("touch reveals then plays a legal card and leaves a dimmed card fixed", () => {
		assert.equal(
			resolveHandPress({ legal: false, touch: true, revealed: false }),
			"ignore",
		);
		assert.equal(
			resolveHandPress({ legal: false, touch: true, revealed: true }),
			"ignore",
		);
		assert.equal(
			resolveHandPress({ legal: true, touch: true, revealed: false }),
			"reveal",
		);
		assert.equal(
			resolveHandPress({ legal: true, touch: true, revealed: true }),
			"play",
		);
		assert.equal(
			resolveHandPress({ legal: true, touch: false, revealed: false }),
			"play",
		);
	});
});

function flashPressScene(isNarrow = true, withheld = null) {
	const clicked = [],
		keys = new Map(),
		opened = [],
		lifted = new Set();
	const rows = ["a", "b"].map((id) => {
		const row = {
			dataset: { card: id },
			classList: {
				contains: () => lifted.has(id),
				add: () => lifted.add(id),
				remove: () => lifted.delete(id),
			},
		};
		row.button = {
			dataset: { move: JSON.stringify({ type: "choose", id }) },
			getAttribute: () => id,
			matches: (selector) => selector === ".pick",
			closest: (selector) => {
				if (["li", ".flash-board > li"].includes(selector)) {
					return row;
				}
				if (
					[
						"#table,#question-window",
						"button,a,.choice-item",
						".pick",
					].includes(selector)
				) {
					return row.button;
				}
				return null;
			},
		};
		return row;
	});
	const noop = () => undefined;
	const actions = rows.map((row) => ({ type: "choose", id: row.dataset.card }));
	runForestModules({
		paths: [
			"features/table/managers/table-control-routing.mjs",
			"features/table/managers/question-window.mjs",
			"features/table/managers/card-presses.mjs",
			"features/table/managers/deferred-board-views.mjs",
		],
		source: "",
		sandbox: {
			resolveHandPress,
			tableScene: {
				controls: actions
					.filter((a) => a.id !== withheld)
					.map((action) => ({ target: action.id, action })),
			},
			playing: { table: {}, actions: () => actions },
			main: { dataset: { screen: "play" } },
			table: { dataset: {} },
			pageDocument: {
				addEventListener: (type, listener) => {
					if (type === "click") clicked.push(listener);
				},
			},
			bindPageLayerCloser: (handler) => keys.set("Escape", handler),
			bindPageMainAction: noop,
			questionWindow: null,
			stackedArrangement: { matches: isNarrow },
			CREATURE_SELECTOR: ".critter",
			PICK: ".pick",
			HAND_CARD_ITEM: ".hand > li",
			FLASH_PLACES: ".flash-board > li",
			HAND_LI_PICKED: ".hand > li.picked",
			LIFTED_CARDS: ".hand > li.picked, .flash-board > li.picked",
			LEAVE_DIALOG: "#leave",
			PAUSE_ART: ".pause-art",
			PAUSE_CONTROLS: "#pause",
			RULES_OPEN: "rules-open",
			PAUSE_RULES: "[data-paused-tool=rules]",
			PAUSE_END: "[data-paused-tool=end]",
			DRAW_CARD: "draw-card",
			HAND_TOGGLE: ".hand-toggle",
			END_GAME: "over",
			CHOICE_ITEM: ".choice-item",
			focusQuiet: noop,
			writeSpokenWord: noop,
			play: noop,
			formatWord: (key) => key,
			CARD: ".card",
			CARD_RANK: ".rank",
			CARD_CAPTION: ".caption",
			findElement: () => ({
				classList: { contains: () => false },
				dataset: {},
				textContent: "Card",
			}),
			selectElements: (selector) =>
				selector.includes(".flash-board")
					? rows.filter((row) => lifted.has(row.dataset.card))
					: [],
			isMotionBusy: false,
			applyPlayIntent: (type, { id }) => {
				assert.equal(type, "choose");
				opened.push(id);
			},
		},
	});
	return {
		press: (id, detail) =>
			clicked[0]({
				target: rows.find((row) => row.dataset.card === id).button,
				pointerType: (() => {
					if (detail) {
						if (isNarrow) {
							return "touch";
						}
						return "mouse";
					}
					return "";
				})(),
				preventDefault: noop,
				stopImmediatePropagation: noop,
			}),
		escape: keys.get("Escape"),
		state: () => [[...lifted], [...opened]],
	};
}

describe("Flash board cards", () => {
	for (const [label, presses, expected] of [
		[
			"touching another slot lowers the first, and touching it again opens its question",
			[
				["a", 1],
				["b", 1],
				["b", 1],
			],
			[
				[["a"], []],
				[["b"], []],
				[[], ["b"]],
			],
		],
		[
			"Escape lowers the slot, and Enter opens its question without a second press",
			[["a", 1], ["escape"], ["a", 0]],
			[
				[["a"], []],
				[[], []],
				[[], ["a"]],
			],
		],
	]) {
		it(label, () => {
			const scene = flashPressScene();
			for (const [index, [id, detail]] of presses.entries()) {
				if (id === "escape") scene.escape();
				else scene.press(id, detail);
				assert.deepEqual(scene.state(), expected[index]);
			}
		});
	}

	it("a mounted card whose scene control is absent takes no press", () => {
		const scene = flashPressScene(false, "b");
		scene.press("b", 1);
		assert.deepEqual(scene.state(), [[], []]);
		scene.press("a", 1);
		assert.deepEqual(scene.state(), [[], ["a"]]);
	});
	it("a desktop pointer opens a Flash question on its first press", () => {
		const scene = flashPressScene(false);
		scene.press("a", 1);
		assert.deepEqual(scene.state(), [[], ["a"]]);
	});
});
