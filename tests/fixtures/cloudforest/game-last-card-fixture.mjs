// Tables, plays and helpers that the tests of game-last-card share.
import assert from "node:assert/strict";
import {
	buildCheckpointStore,
	storeFixture,
	storeSnapshot,
} from "./table-fixtures.mjs";

export const id = "last-card";

export const suits = ["cone", "leaf", "acorn", "mushroom"];

export const cone = ["number", "cone"];

export const leaf = ["number", "leaf"];

export const joker = ["joker"];

export const special = ["jack", "queen", "king", "ace", "joker"];

export function restoreLastCard(game) {
	const store = storeFixture();
	storeSnapshot(store, game.table);
	const { table, events } = buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		isCheckpointValid: game.engine.isCheckpointValid,
	}).loadPlayCheckpoint();
	assert.deepEqual(events, []);
	assert.deepEqual(table?.covers, ["pause"]);
	game.loadPlayCheckpoint(table);
	game.press("resume");
}

export function finishRoundWithMisses(game) {
	while (!game.table.endReason) {
		if (game.actions("draw").length) game.press("draw");
		else {
			game.press("play");
			game.judge("wrong");
			game.press("next");
		}
	}
}

export function keeperFor(table, engine) {
	const store = storeFixture();
	storeSnapshot(store, { ...table, runningSince: null });
	return buildCheckpointStore({
		store,
		exclusive: (operation) => operation(),
		isCheckpointValid: engine.isCheckpointValid,
	});
}

export function playRightAndAdvance(game) {
	game.press("play");
	game.judge("right");
	game.press("next");
}
