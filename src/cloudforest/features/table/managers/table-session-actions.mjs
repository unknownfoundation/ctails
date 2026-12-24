// Visibility changes reach the clock through table actions.
import { playing, lostTable } from "./table-opening.mjs";
import { pageDocument, table } from "../../../board-page.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { motionBusy } from "./table-motion.mjs";
import { ABANDON, coverActions } from "../engine/table.mjs";
import { answerPresses } from "./play-session.mjs";
import { questionWindow } from "./question-window.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import {
	clearPageInterval,
	isPageHidden,
	startPageReload,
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
		if (playing?.table?.runningSince != null && !isPageHidden(pageDocument))
			applyPlayIntent("clock");
	}, readMilliseconds("--second"));
}
export function applyPlayIntent(type, fields = {}) {
	if (!playing?.table || playing.table.endReason || lostTable) return;
	if (
		motionBusy &&
		type !== ABANDON &&
		!coverActions.includes(type) &&
		!(answerPresses.has(type) && isQuestionReady(questionWindow))
	)
		return;
	const action = playing
		.actions()
		.find(
			(action) =>
				action.type === type &&
				Object.entries(fields).every(([key, value]) => action[key] === value),
		);
	if (action) return playing.applyPlayAction(action).catch(showGameProblem);
}
export function startPlayingAgain() {
	if (lostTable) {
		startPageReload();
		return;
	}
	const covers = playing.table.covers;
	if (isSetupReview() && !isPageHidden(pageDocument) && covers.includes("away"))
		return applyPlayIntent("visible");
	if (isSetupReview() && covers.includes("sleep"))
		return applyPlayIntent("wake");
	if (!covers.length) {
		paintTableCover(table, "");
		return;
	}
	return applyPlayIntent("resume");
}

export async function startAfterRulesOnPageReturn() {
	try {
		await startAfterRules();
	} catch (error) {
		console.warn("Could not resume the table after Rules", error);
	}
}

export async function applyVisibilityMove() {
	if (lostTable) return;
	await playing
		.applyVisibility(isPageHidden(pageDocument))
		.catch(showGameProblem);
	if (!isPageHidden(pageDocument)) await startAfterRulesOnPageReturn();
}
