// A prepared sitting plays its earlier answers through the engine and then stands at one instant until the reader acts.

import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { resolveCountdownSignal } from "../../../../shared/controls/resolve-countdown-signal.mjs";
import {
	bindBrowserClock,
	readMonotonicTime,
	runningClock,
} from "../../../adapters/browser-time.mjs";
import { writeQuizTitle } from "../../../adapters/page-elements.mjs";
import { formatWord, rules } from "../../../adapters/script-words.mjs";
import { buildStandingClock } from "../../../adapters/standing-clock.mjs";
import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
import { REVIEW_ADDRESS } from "../config/review-address.mjs";
import { LINK_WITH_ADDRESS } from "../consts/quiz-selectors.mjs";
import { QUESTION_PHASE } from "../consts/sitting-phase.mjs";
import {
	hasSeveralRequiredPicks,
	selectCorrectChoices,
} from "../engine/answer-choices.mjs";
import {
	buildReviewQuestionOrder,
	findLongestWrongChoice,
	findReviewQuestion,
	resolveReviewLength,
} from "../engine/review-arrangement.mjs";
import {
	applySittingInput,
	buildQuestionControls,
	buildSittingOpening,
} from "../engine/sitting.mjs";
import { buildSittingReport } from "../engine/sitting-report.mjs";
import { showClockSignal, stopClockForAbsence } from "./answer-timer.mjs";
import { showLeaveDialog } from "./leave-quiz.mjs";
import { showCurrentPicks, showQuestion } from "./question-controls.mjs";
import { applySittingTransition } from "./quiz-session.mjs";
import { capacity } from "./quiz-setup.mjs";
import { quizCatalogue, readQuizOffer, visitSelection } from "./quiz-visit.mjs";
import { showEnd } from "./report-presentation.mjs";
import {
	applyNextSittingId,
	applySitting,
	applySittingRandom,
	buildInputTag,
	readActiveQuizParts,
	sittingState,
} from "./sitting-state.mjs";
import { showVerdict } from "./verdict-presentation.mjs";

const RIGHT_ANSWER_STATES = Object.freeze([
	"right",
	"paired-evidence",
	"paired-services",
	"sources",
]);

const WRONG_ANSWER_STATES = Object.freeze([
	"wrong",
	"wrong140",
	"statements",
	"evidence",
]);

const PICKED_STATES = Object.freeze([
	"picktwo",
	"sentencepair",
	"longest-pair",
	"longstem",
]);

const buildTransition = (input) =>
	applySittingInput(sittingState.sitting, {
		...buildInputTag(),
		at: sittingState.sitting.lastAt,
		...input,
	});

const applyInput = (input) => {
	applySitting(buildTransition(input).state);
};

const applyAnswer = (isRight, wrongChoice) => {
	const { question } = buildQuestionControls(sittingState.sitting);
	const correct = selectCorrectChoices(question);
	const picks = isRight
		? correct
		: [
				wrongChoice ?? question.choices.find((choice) => !choice.is_right),
				...correct.slice(1),
			];
	for (const choice of picks) applyInput({ type: "pick", choice: choice.id });
	if (picks.length > 1) applyInput({ type: "confirm" });
};

const showPicks = (question, hasOnePick) => {
	applyInput({
		type: "pick",
		choice: question.choices.find((choice) => choice.is_right).id,
	});
	if (!hasOnePick)
		applyInput({
			type: "pick",
			choice: question.choices.find((choice) => !choice.is_right).id,
		});
	showCurrentPicks();
};

const showPreparedQuestion = ({ state, hasOnePick }, { now, shownAt }) => {
	applyInput({ type: "tick", at: shownAt });
	// The bar is drawn while the sitting is paused, so it stands instead of running to nothing under a clock that stands.
	applyInput({ type: "visibility", visible: false });
	showQuestion(true);
	applyInput({ type: "visibility", visible: true });
	const { question, required } = buildQuestionControls(sittingState.sitting);
	const isRight = RIGHT_ANSWER_STATES.includes(state);
	if (isRight || WRONG_ANSWER_STATES.includes(state)) {
		applyAnswer(
			isRight,
			state === "wrong140" ? findLongestWrongChoice(question) : undefined,
		);
		showVerdict(sittingState.sitting.results[question.id], true);
	} else if (state === "late")
		applySittingTransition(buildTransition({ type: "tick", at: now }), true);
	else if (PICKED_STATES.includes(state) && hasSeveralRequiredPicks(required))
		showPicks(question, hasOnePick);
};

const showSentSignal = (signal) => {
	const { phase, signalsSent } = sittingState.sitting;
	const sent = rules.signals.find(
		(item) => item.at === signal && signalsSent.includes(item.signal),
	);
	if (phase === QUESTION_PHASE && sent)
		showClockSignal({ signalId: sent.signal, figure: sent.figure });
};

const showRequestedDialog = (dialog, isMastheadLink) => {
	if (dialog === "away") stopClockForAbsence();
	if (dialog === "leave")
		showLeaveDialog(
			[...sittingState.liveCard.querySelectorAll(LINK_WITH_ADDRESS)].find(
				isMastheadLink,
			),
		);
};

const buildQuestionOrder = ({ state, steps, position, hasSignal }, example) => {
	const candidates = readActiveQuizParts().flatMap((part) => part.questions);
	const isDrawnExample = Boolean(example && state !== "picktwo");
	const isMixedSignal =
		visitSelection.row.dataset.area === ALL_AREAS_SCOPE && hasSignal;
	return buildReviewQuestionOrder({
		candidates,
		special: findReviewQuestion(candidates, { example, state }),
		length: resolveReviewLength(steps, {
			fallback:
				isDrawnExample || isMixedSignal
					? readQuizOffer(capacity).length
					: quizCatalogue.review.length,
			minimum: REVIEW_ADDRESS.minimumStepsCount,
			maximum: REVIEW_ADDRESS.maximumStepsCount,
		}),
		position:
			position ||
			(REVIEW_ADDRESS.positionsIndex[state] ??
				REVIEW_ADDRESS.defaultPositionIndex),
	});
};

const startPreparedSitting = (questions, at) => {
	applySittingRandom(buildSeededRandom(0));
	applySitting(
		buildSittingOpening({
			sittingId: applyNextSittingId(),
			scope: visitSelection.row.dataset.area,
			questions,
			choiceOrders: Object.fromEntries(
				questions.map((question) => [
					question.id,
					question.choices.map((choice) => choice.id),
				]),
			),
			rules,
			signalAt: resolveCountdownSignal,
			seconds: readQuizOffer(capacity).seconds,
			at,
		}).state,
	);
	writeQuizTitle(
		formatWord("site.quizTitle", {
			quiz: visitSelection.row.dataset.name,
			site: formatWord("site.name"),
		}),
	);
};

const applyEarlierAnswers = (count, isRightAt) => {
	for (let index = 0; index < count; index++) {
		applyAnswer(isRightAt(index));
		applyInput({ type: "next" });
	}
};

const showPreparedSitting = (request, { example, isMastheadLink }) => {
	const { state, signal, isClean, dialog } = request;
	const { questions, length, position } = buildQuestionOrder(request, example);
	const { durationMs: duration } = readQuizOffer(capacity);
	const remaining = rules.signals.some((item) => item.at === signal)
		? Math.min(duration, signal * MILLISECONDS_PER_SECOND)
		: duration;
	const now = readMonotonicTime();
	const shownAt = state === "late" ? now - remaining : now;
	startPreparedSitting(questions, shownAt - (duration - remaining));
	if (state === "end" || state === "summit") {
		applyEarlierAnswers(
			length,
			(index) =>
				state === "summit" || !quizCatalogue.review.misses.includes(index),
		);
		showEnd(buildSittingReport(sittingState.sitting), true);
		return;
	}
	applyEarlierAnswers(
		position - 1,
		(index) => isClean || index !== REVIEW_ADDRESS.missPositionIndex,
	);
	showPreparedQuestion(request, { now, shownAt });
	showRequestedDialog(dialog, isMastheadLink);
	showSentSignal(signal);
};

export const showReviewSitting = (request, options) => {
	const clock = buildStandingClock(runningClock);
	bindBrowserClock(clock);
	showPreparedSitting(request, options);
	clock.scheduleStart();
};
