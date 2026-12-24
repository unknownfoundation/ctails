// Report repeats keep the previous questions for the next draw.

import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { resolveCountdownSignal } from "../../../../shared/controls/resolve-countdown-signal.mjs";
import { readMonotonicTime } from "../../../adapters/browser-time.mjs";
import {
	readQuizElement,
	writeQuizTitle,
} from "../../../adapters/page-elements.mjs";
import {
	formatWord,
	rules,
	writeWord,
} from "../../../adapters/script-words.mjs";
import { readSittingSeed } from "../adapters/sitting-seed.mjs";
import { SIGNAL_LOG } from "../consts/quiz-selectors.mjs";
import { drawQuestions } from "../engine/draw-questions.mjs";
import { buildSittingOpening } from "../engine/sitting.mjs";
import { paintQuestionRestart } from "../views/live-question.mjs";
import { paintEmptyClockSignals } from "../views/timer-bar.mjs";
import { clearPendingSignals, isClockAvailable } from "./answer-timer.mjs";
import { hasOpenDialog } from "./dialog-state.mjs";
import { hideOpenDialog } from "./dialogs.mjs";
import { applySittingTransition } from "./quiz-session.mjs";
import { capacity, listAreaIds } from "./quiz-setup.mjs";
import { answerHistory, readQuizOffer, visitSelection } from "./quiz-visit.mjs";
import {
	applyNextSittingId,
	applySittingRandom,
	readActiveQuizParts,
	sittingState,
	stopReviewClockHold,
} from "./sitting-state.mjs";

export const startQuizSitting = (requestedLength) => {
	const offer = readQuizOffer(capacity);
	const length = requestedLength ?? offer.length;
	const parts = readActiveQuizParts();
	if (!(parts.length && length)) return;
	applySittingRandom(buildSeededRandom(readSittingSeed()));
	const areaOrder = listAreaIds(visitSelection.row.dataset.area);
	const histories = Object.fromEntries(
		areaOrder.map((id) => [id, answerHistory.readAnsweredIds(id)]),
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
	if (draw.areasRestarted.length)
		paintQuestionRestart(readQuizElement(".restart-say"), writeWord);
	if (hasOpenDialog()) hideOpenDialog(false);
	stopReviewClockHold();
	clearPendingSignals();
	paintEmptyClockSignals(readQuizElement(SIGNAL_LOG));
	const transition = buildSittingOpening({
		...draw,
		sittingId: applyNextSittingId(),
		scope: visitSelection.row.dataset.area,
		rules,
		signalAt: resolveCountdownSignal,
		seconds: offer.seconds,
		at: readMonotonicTime(),
		visible: isClockAvailable(),
	});
	writeQuizTitle(
		formatWord("site.quizTitle", {
			quiz: visitSelection.row.dataset.name,
			site: formatWord("site.name"),
		}),
	);
	applySittingTransition(transition);
};
