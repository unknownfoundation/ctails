// Beats use tenths of a second so CSS and the sound cue share the same family duration.

import { readReducedMotion } from "../../../../shared/adapters/screen.mjs";
import { end, main } from "../../../adapters/board-page.mjs";
import {
	clearPageTask,
	schedulePageTask,
} from "../../../adapters/page-lifecycle.mjs";
import { writeSoundCue } from "../../../adapters/sound-cues.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { SOUND_WIN } from "../../../consts/game-vocabulary.mjs";
import {
	isEndingScreenShown,
	paintAwardLength,
	paintAwardMotionStart,
} from "../views/award-ceremony.mjs";

let awardFinish;

let awardCheer;

export const startEndCeremony = ({
	timing,
	unit,
	isStacked,
	placeCount,
	hasWinner,
	stopEndCeremony,
}) => {
	if (readReducedMotion()) {
		if (hasWinner && isEndingScreenShown(main)) writeSoundCue(SOUND_WIN);
		stopEndCeremony();
		return;
	}
	const [allAt, finish] = timing.slice(placeCount);
	paintAwardLength(end, allAt, finish - allAt);
	const duration = isStacked
		? readMilliseconds("--winner-moment")
		: finish * unit;
	const cheerAt = isStacked ? 0 : timing[placeCount - 1] * unit;
	paintAwardMotionStart(end);
	awardFinish = schedulePageTask(stopEndCeremony, duration);
	if (hasWinner)
		awardCheer = schedulePageTask(() => {
			if (isEndingScreenShown(main)) writeSoundCue(SOUND_WIN);
		}, cheerAt);
};

export const stopEndCeremonyTimers = () => {
	if (awardFinish !== undefined) clearPageTask(awardFinish);
	if (awardCheer !== undefined) clearPageTask(awardCheer);
	awardFinish = awardCheer = undefined;
};
