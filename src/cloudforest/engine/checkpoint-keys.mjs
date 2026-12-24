// A pointer selects the only recoverable checkpoint.
import { GAME } from "../consts/game-vocabulary.mjs";
import { isSnapshotRecord } from "./checkpoint-version.mjs";

export const CURRENT_GAME_KEY = "cloudforest.current-table-key";
const GAME_KEYS = Object.freeze({
	[GAME.lastCard]: "cloudforest.table-checkpoint.v18.last-card",
	[GAME.ladder]: "cloudforest.table-checkpoint.v18.ladder",
	[GAME.collect]: "cloudforest.table-checkpoint.v18.collect",
	[GAME.flash]: "cloudforest.table-checkpoint.v18.flash",
});
export const RETIRED_GAME_KEYS = Object.freeze([
	"cloudforest.game.current",
	"cloudforest.game.v18.last-card",
	"cloudforest.game.v18.ladder",
	"cloudforest.game.v18.collect",
	"cloudforest.game.v18.flash",
	"cloudforest.game.v17.last-card",
	"cloudforest.game.v17.ladder",
	"cloudforest.game.v17.collect",
	"cloudforest.game.v15.flash",
	"cloudforest.game.v16.last-card",
	"cloudforest.game.v16.ladder",
	"cloudforest.game.v15.collect",
]);
export const findSnapshotKey = (game) =>
	Object.hasOwn(GAME_KEYS, game) ? GAME_KEYS[game] : null;
export function listSnapshotKeys() {
	return Object.values(GAME_KEYS);
}

export function isSnapshot(table, key) {
	const expected = findSnapshotKey(table?.game);
	return expected !== null && key === expected && isSnapshotRecord(table);
}
