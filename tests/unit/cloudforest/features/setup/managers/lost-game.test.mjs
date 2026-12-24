// A lost checkpoint returns to setup with its original game.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/setup/managers/lost-game.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("a lost Collect save starts Collect and sends its information notice", async () => {
	let chosen;
	const started = [];
	const notices = [];
	const replace = runForestModules({
		paths: ["features/setup/managers/lost-game.mjs"],
		source: "\nloadAnswerIndex=async()=>{};startReplacementGame",
		sandbox: {
			window: {},
			setupDialogElement: null,
			parameterNames: {},
			address: new URLSearchParams(),
			GAME_LAST_CARD: "last-card",
			gameData: { shared: {}, offers: {} },
			savedGame: () => undefined,
			settings: () => undefined,
			readSetupAreas: () => [],
			loadDecks: () => undefined,
			loadTableStyles: () => undefined,
			applySelectedGame: (game) => {
				chosen = game;
			},
			findGameCard: (g) => g,
			showSetup: () => undefined,
			startGame: () => started.push(chosen),
			showPartError: assert.fail,
			showForestNotice: (key) => notices.push(key),
		},
	});
	await replace("collect");
	assert.deepEqual(started, ["collect"]);
	assert.deepEqual(notices, ["notice.lost"]);
});
