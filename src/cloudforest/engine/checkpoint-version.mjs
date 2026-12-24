// Checkpoint schema versions are independent of storage-key spelling.
import { GAME } from "../consts/game-vocabulary.mjs";

const CHECKPOINT_VERSION = 18;
const CHECKPOINT_VERSIONS = Object.freeze({
	[GAME.lastCard]: CHECKPOINT_VERSION,
	[GAME.ladder]: CHECKPOINT_VERSION,
	[GAME.collect]: CHECKPOINT_VERSION,
	[GAME.flash]: CHECKPOINT_VERSION,
});
export const findCheckpointVersion = (game) =>
	Object.hasOwn(CHECKPOINT_VERSIONS, game) ? CHECKPOINT_VERSIONS[game] : null;

export function isCheckpointRecord(table) {
	return (
		table.v === findCheckpointVersion(table.game) &&
		typeof table.tableId === "string" &&
		table.tableId.length > 0 &&
		Number.isSafeInteger(table.revision) &&
		table.revision >= 0 &&
		typeof table.phase === "string" &&
		Array.isArray(table.seats) &&
		Array.isArray(table.areas) &&
		typeof table.answerMs === "number"
	);
}

export function isSamePosition(first, second) {
	if (first === null || second === null) return first === second;
	return (
		first.tableId === second.tableId &&
		first.game === second.game &&
		first.revision === second.revision
	);
}
