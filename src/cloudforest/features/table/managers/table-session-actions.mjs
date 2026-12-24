// Visibility changes reach the clock through table actions.
import { logError } from "../../../../shared/logger.mjs";
import {
	COVER_REASON_AWAY,
	COVER_REASON_SLEEP,
	ACTION_VISIBLE,
	ACTION_WAKE,
	ACTION_RESUME,
	ACTION_CLOCK,
} from "../../../consts/game-vocabulary.mjs";
import { playing, isTableLost } from "./table-opening.mjs";
import { pageDocument, table } from "../../../board-page.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { isMotionBusy } from "./table-motion.mjs";
import { ABANDON, coverActions } from "../engine/table.mjs";
import { answerPresses } from "./play-session.mjs";
import { questionWindow } from "./question-window.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import {
	clearPageInterval,
	isPageHidden,
	writePageReload,
	schedulePageInterval,
} from "../../../adapters/page-lifecycle.mjs";
import { isQuestionReady, paintTableCover } from "../views/table-cover.mjs";

let startAfterRules;
let isSetupReview;
export let playingClock;

export function bindTableSessionActions({
	startAfterRules: resumeAfterRulesInput,
	isSetupReview: readSetupReview,
}) {
	startAfterRules = resumeAfterRulesInput;
	isSetupReview = readSetupReview;
}

export function startPlayClock() {
	clearPageInterval(playingClock);
	playingClock = schedulePageInterval(() => {
		if (
			(playing?.table?.runningSince ?? null) !== null &&
			!isPageHidden(pageDocument)
		)
			applyPlayIntent(ACTION_CLOCK);
	}, readMilliseconds("--second"));
}
export function applyPlayIntent(type, fields = {}) {
	if (!playing?.table || playing.table.endReason || isTableLost) return;
	if (
		isMotionBusy &&
		type !== ABANDON &&
		!coverActions.includes(type) &&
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
}
export function startPlayingAgain() {
	if (isTableLost) {
		writePageReload();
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
}

export async function startAfterRulesOnPageReturn() {
	try {
		await startAfterRules();
	} catch (error) {
		logError("Could not resume the table after Rules", error);
	}
}

export async function applyVisibilityMove() {
	if (isTableLost) return;
	await playing
		.applyVisibility(isPageHidden(pageDocument))
		.catch(showGameProblem);
	if (!isPageHidden(pageDocument)) await startAfterRulesOnPageReturn();
}
