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
	ACTION_VISIBLE,
	ACTION_WAKE,
	COVER_ACTIONS,
	COVER_REASON_AWAY,
	COVER_REASON_SLEEP,
} from "../../../consts/game-vocabulary.mjs";
import { bindPlayVisibility } from "../adapters/play-page.mjs";
import { isQuestionReady, paintTableCover } from "../views/table-cover.mjs";
import { answerPresses } from "./play-session.mjs";
import { questionWindow } from "./question-window.mjs";
import { isMotionBusy } from "./table-motion.mjs";
import { isTableLost, playing, writeCatchUpReload } from "./table-opening.mjs";

let startAfterRules;

let isSetupReview;

export let playingClock;

export const bindTableSessionActions = ({
	startAfterRules: startAfterRulesInput,
	isSetupReview: isSetupReviewInput,
}) => {
	startAfterRules = startAfterRulesInput;
	isSetupReview = isSetupReviewInput;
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
	if (
		isSetupReview() &&
		!isPageHidden(pageDocument) &&
		covers.includes(COVER_REASON_AWAY)
	)
		return applyPlayIntent(ACTION_VISIBLE);
	if (isSetupReview() && covers.includes(COVER_REASON_SLEEP))
		return applyPlayIntent(ACTION_WAKE);
	if (!covers.length) {
		paintTableCover(table, "");
		return;
	}
	return applyPlayIntent(ACTION_RESUME);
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
