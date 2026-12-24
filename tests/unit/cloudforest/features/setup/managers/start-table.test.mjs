// Setup only starts a table with the selection that survived its deferred loading.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/setup/managers/start-table.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("starts the selected game only after both parts arrive", async () => {
	let tableReady;
	let boardReady;
	const started = [];
	const draft = { game: "last-card", seats: 2 };
	const { start, connect } = runForestModules(
		["features/setup/managers/start-table.mjs"],
		"({ start: startGame, connect: bindStartTable })",
		{
			seatsParameter: "seats",
			readChosenSetupValue: () => "2",
			readStartFields: () => ({ game: "last-card", isOpen: true, page: "2" }),
			setupDialogElement: {},
			gameData: { offers: { "last-card": {} } },
			isOfferReady: () => true,
			buildSetupPosition: () => draft,
			soundOn: false,
		},
		{ skipInitializers: ["features/setup/managers/start-table.mjs"] },
	);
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
