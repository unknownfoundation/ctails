import assert from "node:assert/strict";
import { it } from "node:test";
import { readAreaNames } from "../../../../../../src/cloudforest/features/setup/adapters/setup-fields.mjs";
import { areaChips } from "../../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	applyBoardPanel,
	bindBoardViews,
} from "../../../../../../src/cloudforest/features/table/managers/deferred-board-views.mjs";
import {
	active,
	act,
} from "../../../../../fixtures/cloudforest/browser-stores-fixture.mjs";

it("flushes the stepped board before focusing the first playable control", async (test) => {
	const { page, play } = await active({ test, gameId: "flash", way: "aloud" });
	bindBoardViews({
		readSetupNameSuggestions: () => ["Ada", "Bee", "Cee", "Dee"],
		readSetupAreaNames: () => readAreaNames(areaChips),
	});
	const table = page.getElementById("table");
	let panel = table.querySelector(".game-panel-flash");
	if (!panel) {
		panel = page.createElement("section");
		panel.className = "game-panel-flash";
		table.append(panel);
	}
	const changes = [];
	const disabled = page.createElement("button");
	disabled.disabled = true;
	let firstPlayable;
	const remove = table.classList.remove.bind(table.classList);
	const add = table.classList.add.bind(table.classList);
	table.classList.remove = (name) => {
		changes.push(["remove", name]);
		remove(name);
	};
	table.classList.add = (name) => {
		changes.push(["add", name]);
		add(name);
	};
	Object.defineProperty(table, "offsetWidth", {
		get() {
			changes.push(["flush"]);
			firstPlayable = panel.querySelector("button");
			assert.ok(firstPlayable);
			panel.prepend(disabled);
			const focus = firstPlayable.focus.bind(firstPlayable);
			firstPlayable.focus = (options) => {
				changes.push(["focus"]);
				focus(options);
			};
			return 500;
		},
		configurable: true,
	});
	await act(play, "choose");
	await act(play, "show");
	await act(play, "mark");
	applyBoardPanel(play.table, {
		action: "mark",
		actions: play.actions(),
		handover: true,
	});
	await act(play, "next");
	table.classList.add("is-board-stepping");
	changes.length = 0;
	applyBoardPanel(play.table, {
		action: "next",
		actions: play.actions(),
		handover: false,
	});
	assert.equal(table.dataset.gameState, "pick");
	assert.equal(table.classList.contains("is-board-stepping"), true);
	assert.deepEqual(changes, [
		["remove", "is-board-stepping"],
		["flush"],
		["add", "is-board-stepping"],
		["focus"],
	]);
	assert.equal(panel.querySelector("button"), disabled);
	assert.equal(disabled.disabled, true);
	assert.equal(page.activeElement, firstPlayable);
});
