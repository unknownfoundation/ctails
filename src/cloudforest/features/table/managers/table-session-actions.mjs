// Visibility changes reach the clock through table actions.
import { playing, lostTable } from "./table-opening.mjs";
import { pageDocument, table } from "../../../board-page.mjs";
import { readMilliseconds } from "./token-reads.mjs";
import { motionBusy } from "./table-motion.mjs";
import { ABANDON, COVER_ACTIONS } from "../../../engine/table.mjs";
import { ANSWER_PRESSES } from "./play-session.mjs";
import { questionWindow } from "./question-window.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import { reviewSetup } from "../../setup/managers/areas.mjs";

let resumeAfterRules;

export function connectTableSessionActions({
	resumeAfterRules: resumeAfterRulesInput,
}) {
	resumeAfterRules = resumeAfterRulesInput;
}

export function armPlayClock() {
	window.clearInterval(playingClock);
	playingClock = window.setInterval(() => {
		if (playing?.table?.runningSince != null && !pageDocument.hidden)
			sendPlay("clock");
	}, readMilliseconds("--second"));
}
export function sendPlay(type, fields = {}) {
	if (!playing?.table || playing.table.endReason || lostTable) return;
	if (
		motionBusy &&
		type !== ABANDON &&
		!COVER_ACTIONS.includes(type) &&
		!(
			ANSWER_PRESSES.has(type) &&
			!questionWindow.hidden &&
			!questionWindow.getAnimations().length
		)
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
		location.reload();
		return;
	}
	const covers = playing.table.covers;
	if (reviewSetup && !pageDocument.hidden && covers.includes("away"))
		return sendPlay("visible");
	if (reviewSetup && covers.includes("sleep")) return sendPlay("wake");
	if (!covers.length) {
		table.dataset.cover = "";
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
	await playing.visibility(pageDocument.hidden).catch(showGameProblem);
	if (!pageDocument.hidden) await resumeAfterRulesOnPageReturn();
}

export let playingClock;
