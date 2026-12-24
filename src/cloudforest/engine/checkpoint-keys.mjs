// A pointer selects the only recoverable checkpoint.
import { GAME } from "../consts/game-vocabulary.mjs";
import { isCheckpointRecord } from "./checkpoint-version.mjs";

export const CURRENT_GAME_KEY = "cloudforest.current-table-key";
const GAME_KEYS = Object.freeze({
	[GAME.lastCard]: "cloudforest.table-checkpoint.last-card",
	[GAME.ladder]: "cloudforest.table-checkpoint.ladder",
	[GAME.collect]: "cloudforest.table-checkpoint.collect",
	[GAME.flash]: "cloudforest.table-checkpoint.flash",
});
export const RETIRED_TABLE_CHECKPOINT_KEYS = Object.freeze([
	"cloudforest.table-checkpoint.v18.last-card",
	"cloudforest.table-checkpoint.v18.ladder",
	"cloudforest.table-checkpoint.v18.collect",
	"cloudforest.table-checkpoint.v18.flash",
]);
export const RETIRED_GAME_KEYS = Object.freeze([
	"cloudforest.game.current",
	...RETIRED_TABLE_CHECKPOINT_KEYS,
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
export const findCheckpointKey = (game) =>
	Object.hasOwn(GAME_KEYS, game) ? GAME_KEYS[game] : null;
export function listCheckpointKeys() {
	return Object.values(GAME_KEYS);
}

export function isCheckpointForKey(table, key) {
	const expected = findCheckpointKey(table?.game);
	return expected !== null && key === expected && isCheckpointRecord(table);
}
