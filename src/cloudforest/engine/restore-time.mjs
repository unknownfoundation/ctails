import { COVER_REASON_PAUSE } from "../consts/game-vocabulary.mjs";
export function applyRestoredTime(table) {
	table.runningSince = null;
	table.visible = true;
	table.covers = [COVER_REASON_PAUSE];
	delete table.answerDeadline;
}
