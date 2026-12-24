// Visibility changes reach the clock through table actions.
import { playing, lostTable } from "./table-opening.mjs";
import { pageDocument, table } from "../../../board-page.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { motionBusy } from "./table-motion.mjs";
import { ABANDON, COVER_ACTIONS } from "../engine/table.mjs";
import { ANSWER_PRESSES } from "./play-session.mjs";
import { questionWindow } from "./question-window.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import {
	clearPageInterval,
	isPageHidden,
	reloadPage,
	schedulePageInterval,
} from "../../../adapters/page-lifecycle.mjs";
import { isQuestionReady, paintTableCover } from "../views/table-cover.mjs";

let resumeAfterRules;
let isSetupReview;
export let playingClock;

export function connectTableSessionActions({
	resumeAfterRules: resumeAfterRulesInput,
	isSetupReview: readSetupReview,
}) {
	resumeAfterRules = resumeAfterRulesInput;
	isSetupReview = readSetupReview;
}

export function armPlayClock() {
	clearPageInterval(playingClock);
	playingClock = schedulePageInterval(() => {
		if (playing?.table?.runningSince != null && !isPageHidden(pageDocument))
			sendPlay("clock");
	}, readMilliseconds("--second"));
}
export function sendPlay(type, fields = {}) {
	if (!playing?.table || playing.table.endReason || lostTable) return;
	if (
		motionBusy &&
		type !== ABANDON &&
		!COVER_ACTIONS.includes(type) &&
		!(ANSWER_PRESSES.has(type) && isQuestionReady(questionWindow))
	)
		return;
	const action = playing
		.actions()
		.find(
			(a) =>
				a.type === type && Object.entries(fields).every(([k, v]) => a[k] === v),
		);
	if (action) return playing.send(action).catch(showGameProblem);
}
export function resumePlaying() {
	if (lostTable) {
		reloadPage();
		return;
	}
	const covers = playing.table.covers;
	if (isSetupReview() && !isPageHidden(pageDocument) && covers.includes("away"))
		return sendPlay("visible");
	if (isSetupReview() && covers.includes("sleep")) return sendPlay("wake");
	if (!covers.length) {
		paintTableCover(table, "");
		return;
	}
	return sendPlay("resume");
}

export async function resumeAfterRulesOnPageReturn() {
	try {
		await resumeAfterRules();
	} catch (error) {
		console.warn("Could not resume the table after Rules", error);
	}
}

export async function visibilityMove() {
	if (lostTable) return;
	await playing.visibility(isPageHidden(pageDocument)).catch(showGameProblem);
	if (!isPageHidden(pageDocument)) await resumeAfterRulesOnPageReturn();
}
