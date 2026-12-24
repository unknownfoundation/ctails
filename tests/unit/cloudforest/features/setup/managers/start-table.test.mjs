// Setup only starts a table with the selection that survived its deferred loading.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/setup/managers/start-table.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

const draft = { game: "last-card", seats: 2 };

function openSetupStart(controls = {}) {
	const { start, connect } = runForestModules({
		paths: ["features/setup/managers/start-table.mjs"],
		source: "({ start: startGame, connect: bindStartTable })",
		sandbox: {
			seatsParameter: "seats",
			readChosenSetupValue: () => "2",
			readStartFields: () => ({ game: "last-card", isOpen: true, page: "2" }),
			setupDialogElement: {},
			gameData: { offers: { "last-card": {} } },
			isOfferReady: () => true,
			buildSetupPosition: () => draft,
			soundOn: false,
			readStartButton: () => ({}),
			paintStartDisabled: () => undefined,
			paintStartAvailability: () => undefined,
			showAreasLine: () => undefined,
			...controls,
		},
		options: { skipInitializers: ["features/setup/managers/start-table.mjs"] },
	});
	return { start, connect };
}

it("starts the selected game only after both parts arrive", async () => {
	let tableReady;
	let boardReady;
	const started = [];
	const { start, connect } = openSetupStart();
	connect({
		loadTable: () =>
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

it("holds Start while a start is pending and lets the offer line decide again when it settles", async () => {
	let boardReady;
	const events = [];
	const startButton = {};
	const { start, connect } = openSetupStart({
		readStartButton: () => startButton,
		paintStartDisabled: (button, disabled) =>
			events.push(["disabled", button === startButton, disabled]),
		paintStartAvailability: (button, disabled) =>
			events.push(["aria-disabled", button === startButton, disabled]),
		showAreasLine: () => events.push("offer line"),
	});
	connect({
		loadTable: () => Promise.resolve(),
		loadBoardViews: () =>
			new Promise((resolve) => {
				boardReady = resolve;
			}),
		startPlaying: () => undefined,
	});
	const pending = start();
	assert.deepEqual(events, [
		["disabled", true, true],
		["aria-disabled", true, true],
	]);
	start();
	assert.equal(events.length, 2);
	boardReady();
	await pending;
	assert.equal(events.at(-1), "offer line");
	assert.equal(events.length, 3);
});
