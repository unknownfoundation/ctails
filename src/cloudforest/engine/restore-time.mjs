import { COVER_REASON_PAUSE } from "../consts/game-vocabulary.mjs";
export function applyRestoredTime(table) {
	table.runningSince = null;
	table.visible = true;
	table.covers = [COVER_REASON_PAUSE];
	// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
	delete table.answerDeadline;
}
