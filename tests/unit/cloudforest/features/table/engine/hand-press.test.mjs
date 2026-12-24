// Cloud Forest cases for touch legality.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveHandPress } from "../../../../../../src/cloudforest/features/table/engine/hand-press.mjs";
import {
	clearCardLifts,
	startCardPresses,
} from "../../../../../../src/cloudforest/features/table/managers/card-presses.mjs";
import {
	bindQuestionWindow,
	bindQuestionWindowElements,
	startQuestionWindow,
} from "../../../../../../src/cloudforest/features/table/managers/question-window.mjs";
import { onTablePress } from "../../../../../../src/cloudforest/features/table/managers/table-control-routing.mjs";
import { applyStoredTableScene } from "../../../../../../src/cloudforest/features/table/managers/table-painting.mjs";
import { bindKeyboard } from "../../../../../../src/shared/keyboard/keyboard.mjs";
import { active } from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";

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

const flashPressScene = async (test, isNarrow = true, withheld = null) => {
	const { page } = await active({ test, gameId: "flash" });
	const table = page.getElementById("table"),
		main = page.getElementById("main");
	main.dataset.screen = "play";
	const board = page.createElement("ol");
	board.className = "flash-board";
	for (const id of ["a", "b"]) {
		const row = page.createElement("li"),
			button = page.createElement("button");
		row.dataset.card = id;
		button.className = "pick";
		button.dataset.move = JSON.stringify({ type: "choose", id });
		button.setAttribute("aria-label", `Card ${id}`);
		row.append(button);
		board.append(row);
	}
	table.append(board);
	const opened = [];
	const actions = ["a", "b"].map((id) => ({ type: "choose", id }));
	applyStoredTableScene({
		controls: actions
			.filter((action) => action.id !== withheld)
			.map((action) => ({ target: action.id, action })),
	});
	const noop = () => undefined;
	bindQuestionWindow({
		applyPointerPause: noop,
		applyQuietFocus: noop,
		onTablePress,
		clearCardLifts,
		applyPlayIntent: (type, { id }) => {
			assert.equal(type, "choose");
			opened.push(id);
		},
	});
	bindQuestionWindowElements(null, null);
	startQuestionWindow();
	startCardPresses(() => undefined);
	const select = page.querySelectorAll.bind(page);
	page.querySelectorAll = (selector) =>
		selector === "dialog:modal" ? [] : select(selector);
	bindKeyboard([{ action: "closeTopLayer", keys: ["Escape"] }], []);
	const pointerType = isNarrow ? "touch" : "mouse";
	return {
		press(id, detail) {
			onTablePress({
				target: board.querySelector(`[data-card="${id}"] button`),
				button: 0,
				pointerType: detail ? pointerType : "",
				preventDefault: noop,
				stopImmediatePropagation: noop,
			});
		},
		escape() {
			for (const listener of page.listeners.get("keydown"))
				listener({ key: "Escape", target: table, preventDefault: noop });
		},
		state: () => [
			board.querySelectorAll("li.picked").map((row) => row.dataset.card),
			[...opened],
		],
	};
};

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
		it(label, async (test) => {
			const scene = await flashPressScene(test);
			for (const [index, [id, detail]] of presses.entries()) {
				if (id === "escape") scene.escape();
				else scene.press(id, detail);
				assert.deepEqual(scene.state(), expected[index]);
			}
		});
	}

	it("a mounted card whose scene control is absent takes no press", async (test) => {
		const scene = await flashPressScene(test, false, "b");
		scene.press("b", 1);
		assert.deepEqual(scene.state(), [[], []]);
		scene.press("a", 1);
		assert.deepEqual(scene.state(), [[], ["a"]]);
	});
	it("a desktop pointer opens a Flash question on its first press", async (test) => {
		const scene = await flashPressScene(test, false);
		scene.press("a", 1);
		assert.deepEqual(scene.state(), [[], ["a"]]);
	});
});
