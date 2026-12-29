// Visibility changes reach the clock through table actions.

import { logError } from "../../../../shared/logger.mjs";
import { pageDocument, table } from "../../../adapters/board-page.mjs";
import { showGameProblem } from "../../../adapters/notices.mjs";
import {
	clearPageInterval,
	isPageHidden,
	schedulePageInterval,
} from "../../../adapters/page-lifecycle.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import {
	ACTION_ABANDON,
	ACTION_CLOCK,
	ACTION_RESUME,
	COVER_ACTIONS,
} from "../../../consts/game-vocabulary.mjs";
import { bindPlayVisibility } from "../adapters/play-page.mjs";
import { isQuestionReady, paintTableCover } from "../views/table-cover.mjs";
import { answerPresses } from "./play-session.mjs";
import { questionWindow } from "./question-window.mjs";
import { isMotionBusy } from "./table-motion.mjs";
import { isTableLost, playing, writeCatchUpReload } from "./table-opening.mjs";

let startAfterRules;

let readResumeAction;

export let playingClock;

export const bindTableSessionActions = ({
	startAfterRules: startAfterRulesInput,
	readResumeAction: readResumeActionInput = () => ACTION_RESUME,
}) => {
	startAfterRules = startAfterRulesInput;
	readResumeAction = readResumeActionInput;
};

export const stopPlayClock = () => {
	clearPageInterval(playingClock);
	playingClock = undefined;
};

export const applyPlayIntent = (type, fields = {}) => {
	if (!playing?.table || playing.table.endReason || isTableLost) return;
	if (
		isMotionBusy &&
		type !== ACTION_ABANDON &&
		!COVER_ACTIONS.includes(type) &&
		!(answerPresses.has(type) && isQuestionReady(questionWindow))
	)
		return;
	const action = playing
		.actions()
		.find(
			(candidateAction) =>
				candidateAction.type === type &&
				Object.entries(fields).every(
					([key, value]) => candidateAction[key] === value,
				),
		);
	if (action) return playing.applyPlayAction(action).catch(showGameProblem);
};

export const startPlayClock = () => {
	stopPlayClock();
	playingClock = schedulePageInterval(() => {
		if (
			(playing?.table?.runningSince ?? null) !== null &&
			!isPageHidden(pageDocument)
		)
			applyPlayIntent(ACTION_CLOCK);
	}, readMilliseconds("--second"));
};

export const startPlayingAgain = () => {
	if (isTableLost) {
		writeCatchUpReload();
		return;
	}
	const covers = playing.table.covers;
	if (!covers.length) {
		paintTableCover(table, "");
		return;
	}
	return applyPlayIntent(readResumeAction(covers));
};

export const startAfterRulesOnPageReturn = async () => {
	try {
		await startAfterRules();
	} catch (error) {
		logError("Could not resume the table after Rules", error);
	}
};

export const applyVisibilityMove = async () => {
	if (isTableLost) return;
	await playing
		.applyVisibility(isPageHidden(pageDocument))
		.catch(showGameProblem);
	if (!isPageHidden(pageDocument)) await startAfterRulesOnPageReturn();
};

export const bindTableVisibility = () => {
	bindPlayVisibility(pageDocument, () => {
		if (playing?.table && !playing.table.endReason)
			return applyVisibilityMove().catch(showGameProblem);
	});
};
