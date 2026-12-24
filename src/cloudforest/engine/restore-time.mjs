import {
	COVER_REASON_PAUSE,
	EVENT_NEWER_TABLE_FOUND,
} from "../consts/game-vocabulary.mjs";

const applyPausedTime = (tablePosition) => {
	tablePosition.runningSince = null;
	tablePosition.covers = [COVER_REASON_PAUSE];
	// biome-ignore lint/performance/noDelete: the own property must be absent in the persisted and fingerprinted record; undefined leaves the key
	delete tablePosition.answerDeadline;
};

export const applyRestoredTime = (tablePosition) => {
	tablePosition.visible = true;
	applyPausedTime(tablePosition);
};

export const buildCheckpointConflict = (expected) => {
	const table = expected ? { ...expected } : null;
	if (table) applyPausedTime(table);
	return { table, events: [{ type: EVENT_NEWER_TABLE_FOUND }] };
};
