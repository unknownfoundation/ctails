// Report repeats keep the previous questions for the next draw.
import {
	visitSelection,
	historyManager,
	readQuizOffer,
} from "./quiz-visit.mjs";
import { capacity, getAreaIds } from "./quiz-setup.mjs";
import {
	applyNextSittingId,
	applySittingRandom,
	readActiveQuizParts,
	sittingState,
	stopReviewClockHold,
} from "./sitting-state.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { drawQuestions } from "../engine/draw-questions.mjs";
import { $, RULES, put, say } from "../../../adapters/core.mjs";
import { SIGNAL_LOG } from "../consts/quiz-selectors.mjs";
import { paintQuestionRestart } from "../views/live-question.mjs";
import { clearClockSignals } from "../views/timer-bar.mjs";
import { dialogState } from "./dialog-state.mjs";
import { closeDialog } from "./dialogs.mjs";
import { clockAvailable, withdrawSignals } from "./answer-timer.mjs";
import { start } from "../engine/sitting.mjs";
import { resolveCountdownSignal } from "../../../../shared/controls/resolve-countdown-signal.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { consume } from "./quiz-session.mjs";
import { readMonotonicTime } from "../../../adapters/browser-time.mjs";
import { readSittingSeed } from "../adapters/quiz-input.mjs";
export function begin(requestedLength) {
	const offer = readQuizOffer(capacity);
	const length = requestedLength ?? offer.length;
	const parts = readActiveQuizParts();
	if (!parts.length || !length) return;
	applySittingRandom(buildSeededRandom(readSittingSeed()));
	const areaOrder = getAreaIds(visitSelection.row.dataset.area);
	const histories = Object.fromEntries(
		areaOrder.map((id) => [id, historyManager.answered(id)]),
	);
	const previous =
		requestedLength === undefined
			? []
			: sittingState.sitting.questions.map((question) => question.id);
	const draw = drawQuestions({
		areas: parts,
		scope: visitSelection.row.dataset.area,
		length,
		histories,
		previous,
		areaOrder,
		random: sittingState.random,
	});
	if (draw.areasRestarted.length) paintQuestionRestart($(".restart-say"), put);
	if (dialogState.dialog) closeDialog(false);
	stopReviewClockHold();
	withdrawSignals();
	clearClockSignals($(SIGNAL_LOG));
	const transition = start({
		...draw,
		sittingId: applyNextSittingId(),
		scope: visitSelection.row.dataset.area,
		rules: RULES,
		signalAt: resolveCountdownSignal,
		seconds: offer.durationMs / MILLISECONDS_PER_SECOND,
		at: readMonotonicTime(),
		visible: clockAvailable(),
	});
	document.title = say("site.quizTitle", {
		quiz: visitSelection.row.dataset.name,
		site: say("site.name"),
	});
	consume(transition);
}
