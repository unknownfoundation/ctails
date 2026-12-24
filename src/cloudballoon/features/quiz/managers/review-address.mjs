// Review addresses use the review length, or the area's first offer for a drawn example, without recording answers.

import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { resolveCountdownSignal } from "../../../../shared/controls/resolve-countdown-signal.mjs";
import {
	parameters,
	reviewParameters,
	reviewState,
} from "../../../adapters/address.mjs";
import { writeQuizTitle } from "../../../adapters/page-elements.mjs";
import { readMonotonicTime } from "../../../adapters/browser-time.mjs";
import { formatWord, rules } from "../../../adapters/script-words.mjs";
import { ALL_AREAS_SCOPE } from "../../../consts/quiz-vocabulary.mjs";
import { REVIEW_ADDRESS } from "../config/review-address.mjs";
import { LINK_WITH_ADDRESS } from "../consts/quiz-selectors.mjs";
import { QUESTION_PHASE } from "../consts/sitting-phase.mjs";
import {
	selectCorrectChoices,
	hasSeveralRequiredPicks,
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
} from "../engine/sitting.mjs";
import { buildSittingReport } from "../engine/sitting-report.mjs";
import {
	applyClockState,
	showClockSignal,
	stopClockForAbsence,
} from "./answer-timer.mjs";
import { hideOpenDialog } from "./dialogs.mjs";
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
	startReviewClockHold,
	startReviewSitting,
} from "./sitting-state.mjs";
import { showVerdict } from "./verdict-presentation.mjs";

let isMastheadLink;

export let dialogAt;

export const reviewStates = [
	"question",
	"right",
	"wrong",
	"wrong140",
	"late",
	"end",
	"summit",
];

export let requestedSeconds;

const applyReview = (input) => {
	applySitting(
		applySittingInput(sittingState.sitting, {
			...buildInputTag(),
			at: sittingState.sitting.lastAt,
			...input,
		}).state,
	);
};

const applyReviewAnswers = (isRight, wrongChoice) => {
	const question = buildQuestionControls(sittingState.sitting).question;
	const correct = selectCorrectChoices(question);
	const picks = isRight
		? correct
		: [
				wrongChoice ?? question.choices.find((choice) => !choice.is_right),
				...correct.slice(1),
			];
	for (const choice of picks) applyReview({ type: "pick", choice: choice.id });
	if (picks.length > 1) applyReview({ type: "confirm" });
};

const showReviewQuestion = (now, shownAt) => {
	applyReview({ type: "tick", at: shownAt });
	showQuestion(true);
	const question = buildQuestionControls(sittingState.sitting).question;
	if (
		[
			"right",
			"wrong",
			"wrong140",
			"statements",
			"evidence",
			"paired-evidence",
			"paired-services",
			"sources",
		].includes(reviewState)
	) {
		const longestWrong =
			reviewState === "wrong140" ? findLongestWrongChoice(question) : undefined;
		applyReviewAnswers(
			["right", "paired-evidence", "paired-services", "sources"].includes(
				reviewState,
			),
			longestWrong,
		);
		showVerdict(sittingState.sitting.results[question.id], true);
	} else if (reviewState === "late") {
		applySittingTransition(
			applySittingInput(sittingState.sitting, {
				...buildInputTag(),
				type: "tick",
				at: now,
			}),
			true,
		);
	} else if (
		["picktwo", "sentencepair", "longest-pair", "longstem"].includes(
			reviewState,
		) &&
		hasSeveralRequiredPicks(
			buildQuestionControls(sittingState.sitting).required,
		)
	) {
		applyReview({
			type: "pick",
			choice: question.choices.find((choice) => choice.is_right).id,
		});
		if (parameters.get(reviewParameters.picked) !== "1")
			applyReview({
				type: "pick",
				choice: question.choices.find((choice) => !choice.is_right).id,
			});
		showCurrentPicks();
	}
};

const applyReviewHold = (signal) => {
	applyReview({ type: "visibility", visible: false });
	if (dialogAt === "away") stopClockForAbsence();
	if (dialogAt === "leave")
		showLeaveDialog(
			[...sittingState.liveCard.querySelectorAll(LINK_WITH_ADDRESS)].find(
				isMastheadLink,
			),
		);
	if (sittingState.sitting.phase === QUESTION_PHASE && signal) {
		applyClockState();
		const due = rules.signals.find(
			(item) =>
				item.at === signal &&
				sittingState.sitting.signalsSent.includes(item.signal),
		);
		if (due) showClockSignal({ signalId: due.signal, figure: due.figure });
	}
};

export const showReviewSitting = () => {
	hideOpenDialog(false);
	const candidates = readActiveQuizParts().flatMap((part) => part.questions);
	const requested = Number(parameters.get(reviewParameters.steps));
	const hasDrawnExample = Boolean(
		quizCatalogue.reviewCases[reviewState] && reviewState !== "picktwo",
	);
	const defaultLength =
		hasDrawnExample ||
		(visitSelection.row.dataset.area === ALL_AREAS_SCOPE &&
			parameters.has(reviewParameters.signal))
			? readQuizOffer(capacity).length
			: quizCatalogue.review.length;
	const special = findReviewQuestion(candidates, {
		example: quizCatalogue.reviewCases[reviewState],
		state: reviewState,
	});
	const { questions, length, position } = buildReviewQuestionOrder({
		candidates,
		special,
		length: resolveReviewLength(requested, {
			fallback: defaultLength,
			minimum: REVIEW_ADDRESS.minimumStepsCount,
			maximum: REVIEW_ADDRESS.maximumStepsCount,
		}),
		position:
			Math.trunc(Number(parameters.get(reviewParameters.q))) ||
			(REVIEW_ADDRESS.positionsIndex[reviewState] ??
				REVIEW_ADDRESS.defaultPositionIndex),
	});
	applySittingRandom(buildSeededRandom(0));
	const choiceOrders = Object.fromEntries(
		questions.map((question) => [
			question.id,
			question.choices.map((choice) => choice.id),
		]),
	);
	const signal = Number(parameters.get(reviewParameters.signal));
	const { durationMs: duration, seconds } = readQuizOffer(capacity);
	const remaining = rules.signals.some((item) => item.at === signal)
		? Math.min(duration, signal * MILLISECONDS_PER_SECOND)
		: duration;
	startReviewClockHold();
	const now = readMonotonicTime();
	const shownAt = reviewState === "late" ? now - remaining : now;
	startReviewSitting({
		sittingId: applyNextSittingId(),
		scope: visitSelection.row.dataset.area,
		questions,
		choiceOrders,
		rules,
		signalAt: resolveCountdownSignal,
		seconds,
		at: shownAt - (duration - remaining),
	});
	const isEnding = reviewState === "end" || reviewState === "summit";
	for (let index = 0; index < (isEnding ? length : position - 1); index++) {
		applyReviewAnswers(
			isEnding
				? reviewState === "summit" ||
						!quizCatalogue.review.misses.includes(index)
				: parameters.has(reviewParameters.clean) ||
						index !== REVIEW_ADDRESS.missPositionIndex,
		);
		applyReview({ type: "next" });
	}
	writeQuizTitle(
		formatWord("site.quizTitle", {
			quiz: visitSelection.row.dataset.name,
			site: formatWord("site.name"),
		}),
	);
	if (isEnding) {
		showEnd(buildSittingReport(sittingState.sitting), true);
		return;
	}
	showReviewQuestion(now, shownAt);
	applyReviewHold(signal);
};

export const bindReviewAddress = (mastheadLinkPredicate) => {
	isMastheadLink = mastheadLinkPredicate;
	dialogAt = parameters.get(reviewParameters.dialog);
	requestedSeconds = Number(parameters.get(reviewParameters.time));
};
