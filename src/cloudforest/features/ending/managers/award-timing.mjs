// Beats use tenths of a second so CSS and the sound cue share the same family duration.
import {
	awardTimingsTenths,
	sharedSecondAwardsTenths,
	SOLO_AWARDS_WAVE_TENTHS,
	THREE_AWARD_PLACES_COUNT,
} from "../../../config/ending-awards.mjs";
import { gameData, stackedArrangement } from "../../../game-tables.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { end, main } from "../../../board-page.mjs";
import { play } from "../../../adapters/sound-cues.mjs";
import { readReducedMotion } from "../../../../shared/motion/motion.mjs";
import {
	clearPageTask,
	schedulePageTask,
} from "../../../adapters/page-lifecycle.mjs";
import {
	paintAwardMotionStart,
	isEndingScreenShown,
	paintAwardLength,
} from "../views/award-ceremony.mjs";

// A fourth place identifies the trailing group after a shared second.
const FOURTH_AWARD_PLACE = 4;

export function calculateEndAwardTiming(groups) {
	// When a place is shared, its seats take their cue together.
	const sharedSecond =
		groups.length === THREE_AWARD_PLACES_COUNT &&
		groups[1].seats.length === 2 &&
		groups[2].place === FOURTH_AWARD_PLACE;
	if (sharedSecond) return sharedSecondAwardsTenths;
	if (groups.length > 1) return awardTimingsTenths[groups.length];
	const finish =
		gameData.shared.awards.durationMs / readMilliseconds("--award-unit");
	return [0, finish - SOLO_AWARDS_WAVE_TENTHS, finish];
}

export function selectAwardBeat(timing, index) {
	return (
		timing && { at: timing[index], length: timing[index + 1] - timing[index] }
	);
}
export function startEndCeremony({
	timing,
	placeCount,
	hasWinner,
	stopEndCeremony,
}) {
	if (readReducedMotion()) {
		if (hasWinner && isEndingScreenShown(main)) play("win");
		stopEndCeremony();
		return;
	}
	const [allAt, finish] = timing.slice(placeCount);
	paintAwardLength(end, allAt, finish - allAt);
	const unit = readMilliseconds("--award-unit");
	const duration = stackedArrangement.matches
		? readMilliseconds("--winner-moment")
		: finish * unit;
	const cheerAt = stackedArrangement.matches
		? 0
		: timing[placeCount - 1] * unit;
	paintAwardMotionStart(end);
	awardFinish = schedulePageTask(stopEndCeremony, duration);
	if (hasWinner)
		awardCheer = schedulePageTask(() => {
			if (isEndingScreenShown(main)) play("win");
		}, cheerAt);
}

let awardFinish;
let awardCheer;
export function stopEndCeremonyTimers() {
	if (awardFinish !== undefined) clearPageTask(awardFinish);
	if (awardCheer !== undefined) clearPageTask(awardCheer);
	awardFinish = awardCheer = undefined;
}
