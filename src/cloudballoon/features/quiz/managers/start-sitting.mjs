// Report repeats keep the previous questions for the next draw.
import { visitSelection, historyManager, preference } from "./quiz-visit.mjs";
import { capacity, getAreaIds } from "./quiz-setup.mjs";
import {
	applyNextSittingId,
	applySittingRandom,
	sittingState,
	stopReviewClockHold,
} from "./sitting-state.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { drawQuestions } from "../../../engine/draw-questions.mjs";
import { $, RULES, SIGNAL_LOG, put, say } from "../../../adapters/core.mjs";
import { dialogState } from "./dialog-state.mjs";
import { closeDialog } from "./dialogs.mjs";
import { clockAvailable, withdrawSignals } from "./answer-timer.mjs";
import { start } from "../../../engine/sitting.mjs";
import { resolveCountdownSignal } from "../../../../shared/controls/resolve-countdown-signal.mjs";
import { MS_PER_SECOND } from "../../../engine/answer-clock.mjs";
import { consume } from "./quiz-session.mjs";
export function begin(requestedLength) {
	const offer = preference.open(capacity);
	const length = requestedLength ?? offer.length;
	if (!sittingState.activeParts.length || !length) return;
	applySittingRandom(
		buildSeededRandom(crypto.getRandomValues(new Uint32Array(1))[0]),
	);
	const areaOrder = getAreaIds(visitSelection.row.dataset.area);
	const histories = Object.fromEntries(
		areaOrder.map((id) => [id, historyManager.answered(id)]),
	);
	const previous =
		requestedLength === undefined
			? []
			: sittingState.sitting.questions.map((question) => question.id);
	const draw = drawQuestions({
		areas: sittingState.activeParts,
		scope: visitSelection.row.dataset.area,
		length,
		histories,
		previous,
		areaOrder,
		random: sittingState.random,
	});
	if (draw.areasRestarted.length)
		put($(".restart-say"), "question.allAnswered");
	if (dialogState.dialog) closeDialog(false);
	stopReviewClockHold();
	withdrawSignals();
	$(SIGNAL_LOG).replaceChildren();
	const transition = start({
		...draw,
		sittingId: applyNextSittingId(),
		scope: visitSelection.row.dataset.area,
		rules: RULES,
		signalAt: resolveCountdownSignal,
		seconds: offer.durationMs / MS_PER_SECOND,
		at: performance.now(),
		visible: clockAvailable(),
	});
	document.title = say("site.quizTitle", {
		quiz: visitSelection.row.dataset.name,
		site: say("site.name"),
	});
	consume(transition);
}
