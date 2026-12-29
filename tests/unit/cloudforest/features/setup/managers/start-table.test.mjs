// Setup only starts a table with the selection that survived its deferred loading.
import assert from "node:assert/strict";
import { it } from "node:test";
import { loadDecks } from "../../../../../../src/cloudforest/adapters/parts.mjs";
import { applyAnswerIndex } from "../../../../../../src/cloudforest/adapters/answer-index.mjs";
import {
	readSetupAreas,
	showAreasLine,
} from "../../../../../../src/cloudforest/features/setup/managers/areas.mjs";
import {
	applySelectedGame,
	showSetup,
} from "../../../../../../src/cloudforest/features/setup/managers/setup.mjs";
import { buildSetupDraft } from "../../../../../../src/cloudforest/features/setup/managers/setup-draft.mjs";
import {
	bindStartTable,
	startGame,
} from "../../../../../../src/cloudforest/features/setup/managers/start-table.mjs";
import { setup } from "../../../../../fixtures/cloudforest/compose-pages-fixture.mjs";

const openSetupStart = async (test, game = "last-card") => {
	const { page, dialog } = setup("screen=setup&step=game&game=last-card", test);
	await Promise.all([loadDecks(readSetupAreas()), applyAnswerIndex()]);
	applySelectedGame(game);
	showSetup(2);
	return { start: startGame, connect: bindStartTable, page, dialog };
};

it("starts the selected game only after both parts arrive", async (test) => {
	let tableReady;
	let boardReady;
	const started = [];
	const { start, connect } = await openSetupStart(test);
	const draft = buildSetupDraft("last-card", "2");
	connect({
		applyTableResources: () =>
			new Promise((resolve) => {
				tableReady = resolve;
			}),
		loadBoardViews: () =>
			new Promise((resolve) => {
				boardReady = resolve;
			}),
		startPlaying: (game, position) => started.push([game, position]),
	});
	const first = start();
	assert.equal(start(), first);
	tableReady();
	await Promise.resolve();
	assert.deepEqual(started, []);
	boardReady();
	await first;
	assert.deepEqual(started, [["last-card", draft]]);
});

it("holds Start while a start is pending and lets the offer line decide again when it settles", async (test) => {
	let boardReady;
	const { start, connect, page } = await openSetupStart(test);
	const startButton = page.getElementById("start");
	const events = [];
	const set = startButton.setAttribute.bind(startButton);
	const remove = startButton.removeAttribute.bind(startButton);
	startButton.setAttribute = (name, value) => {
		if (name === "disabled" || name === "aria-disabled")
			events.push([name, true]);
		set(name, value);
	};
	startButton.removeAttribute = (name) => {
		if (name === "disabled" || name === "aria-disabled")
			events.push([name, false]);
		remove(name);
	};
	connect({
		applyTableResources: () => Promise.resolve(),
		loadBoardViews: () =>
			new Promise((resolve) => {
				boardReady = resolve;
			}),
		startPlaying: () => undefined,
	});
	const pending = start();
	assert.deepEqual(events, [
		["disabled", true],
		["aria-disabled", true],
	]);
	start();
	assert.equal(events.length, 2);
	boardReady();
	await pending;
	assert.deepEqual(events.slice(2), [
		["disabled", false],
		["aria-disabled", false],
	]);
});

it("recomputing a valid offer during a deferred start keeps Start unavailable until settlement", async (test) => {
	let boardReady;
	const started = [];
	const { start, connect, page, dialog } = await openSetupStart(test, "ladder");
	const button = page.getElementById("start");
	const availability = () => [
		button.disabled,
		!button.hasAttribute("aria-disabled"),
	];
	connect({
		applyTableResources: () => Promise.resolve(),
		loadBoardViews: () =>
			new Promise((resolve) => {
				boardReady = resolve;
			}),
		startPlaying: (game) => started.push(game),
	});
	showAreasLine();
	assert.deepEqual(availability(), [false, true]);
	const pending = start();
	assert.deepEqual(availability(), [true, false]);
	for (const seat of dialog.querySelectorAll('input[name="seats"]'))
		seat.checked = seat.value === "3";
	showAreasLine();
	assert.deepEqual(availability(), [true, false]);
	const chips = dialog.querySelectorAll(".areas .chip");
	for (const chip of chips)
		chip.setAttribute("aria-pressed", String(chip.dataset.area === "storage"));
	showAreasLine();
	assert.deepEqual(availability(), [true, false]);
	const lengths = dialog.querySelectorAll(".length-choices input");
	lengths[0].checked = true;
	await lengths[0].fire("change");
	assert.deepEqual(availability(), [true, false]);
	dialog.hidden = true;
	showAreasLine();
	dialog.hidden = false;
	showAreasLine();
	assert.deepEqual(availability(), [true, false]);
	boardReady();
	await pending;
	assert.deepEqual(started, []);
	assert.deepEqual(availability(), [false, true]);
});
