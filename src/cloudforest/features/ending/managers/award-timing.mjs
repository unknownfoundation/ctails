// Beats use tenths of a second so CSS and the sound cue share the same family duration.
import {
	AWARD_TIMINGS,
	FOUR_WINNERS,
	SHARED_SECOND_AWARDS,
	SOLO_AWARDS_WAVE,
	THREE_WINNERS,
} from "../../../config/ending-awards.mjs";
import { gameData, narrow } from "../../../game-tables.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { end, main } from "../../../board-page.mjs";
import { play } from "../../../adapters/sound-cues.mjs";
import {
	cancelPageTask,
	schedulePageTask,
} from "../../../adapters/page-lifecycle.mjs";
import {
	beginAwardMotion,
	isEndingScreenShown,
	paintAwardLength,
} from "../views/award-ceremony.mjs";

export function endAwardTiming(groups) {
	// When a place is shared, its seats take their cue together.
	const sharedSecond =
		groups.length === THREE_WINNERS &&
		groups[1].seats.length === 2 &&
		groups[2].place === FOUR_WINNERS;
	if (sharedSecond) return SHARED_SECOND_AWARDS;
	if (groups.length > 1) return AWARD_TIMINGS[groups.length];
	const finish =
		gameData.shared.awards.durationMs / readMilliseconds("--award-unit");
	return [0, finish - SOLO_AWARDS_WAVE, finish];
}

export function selectAwardBeat(timing, index) {
	return (
		timing && { at: timing[index], length: timing[index + 1] - timing[index] }
	);
}
export function startEndCeremony(
	timing,
	placeCount,
	hasWinner,
	finishEndCeremony,
) {
	const [allAt, finish] = timing.slice(placeCount);
	paintAwardLength(end, allAt, finish - allAt);
	const unit = readMilliseconds("--award-unit");
	const duration = narrow.matches
		? readMilliseconds("--winner-moment")
		: finish * unit;
	const cheerAt = narrow.matches ? 0 : timing[placeCount - 1] * unit;
	beginAwardMotion(end);
	awardFinish = schedulePageTask(finishEndCeremony, duration);
	if (hasWinner)
		awardCheer = schedulePageTask(() => {
			if (isEndingScreenShown(main)) play("win");
		}, cheerAt);
}

let awardFinish;
let awardCheer;
export function cancelEndCeremonyTimers() {
	if (awardFinish !== undefined) cancelPageTask(awardFinish);
	if (awardCheer !== undefined) cancelPageTask(awardCheer);
	awardFinish = awardCheer = undefined;
}
