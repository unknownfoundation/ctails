// Review addresses use the review length, or the area's first offer for a drawn example, without recording answers.
import {
	$,
	PARAM,
	RULES,
	frozen,
	params,
	say,
} from "../../../adapters/core.mjs";
import { visitSelection, catalogue, readQuizOffer } from "./quiz-visit.mjs";
import {
	applyNextSittingId,
	startReviewSitting,
	applySitting,
	applySittingRandom,
	inputTag,
	readActiveQuizParts,
	sittingState,
	startReviewClockHold,
} from "./sitting-state.mjs";
import { controls, step } from "../engine/sitting.mjs";
import { selectCorrectChoices } from "../engine/answer-choices.mjs";
import {
	arrangeReviewQuestions,
	findLongestWrongChoice,
	findReviewQuestion,
	resolveReviewLength,
} from "../engine/review-arrangement.mjs";
import { REVIEW_ADDRESS } from "../config/review-address.mjs";
import { closeDialog } from "./dialogs.mjs";
import { capacity } from "./quiz-setup.mjs";
import { buildSeededRandom } from "../../../../shared/adapters/build-seeded-random.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { resolveCountdownSignal } from "../../../../shared/controls/resolve-countdown-signal.mjs";
import { showEnd } from "./report-presentation.mjs";
import { report } from "../engine/sitting-report.mjs";
import { drawPicks, showQuestion } from "./question-controls.mjs";
import { showVerdict } from "./verdict-presentation.mjs";
import { consume } from "./quiz-session.mjs";
import {
	announceSignal,
	pauseClockForAway,
	syncClock,
} from "./answer-timer.mjs";
import { openLeave } from "./leave-quiz.mjs";
import { readMonotonicTime } from "../../../adapters/browser-time.mjs";
export let dialogAt;
export const REVIEW_STATES = [
	"question",
	"right",
	"wrong",
	"wrong140",
	"late",
	"end",
	"summit",
];
export let requestedSeconds;
function applyReview(input) {
	applySitting(
		step(sittingState.sitting, {
			...inputTag(),
			at: sittingState.sitting.lastAt,
			...input,
		}).state,
	);
}
function answerReview(isRight, wrongChoice) {
	const question = controls(sittingState.sitting).question;
	const correct = selectCorrectChoices(question);
	const picks = isRight
		? correct
		: [
				wrongChoice ?? question.choices.find((choice) => !choice.is_right),
				...correct.slice(1),
			];
	for (const choice of picks) applyReview({ type: "pick", choice: choice.id });
	if (picks.length > 1) applyReview({ type: "confirm" });
}
export function openReview() {
	closeDialog(false);
	const candidates = readActiveQuizParts().flatMap((part) => part.questions);
	const requested = Number(params.get(PARAM.steps));
	const hasDrawnExample = Boolean(
		catalogue.reviewCases[frozen] && frozen !== "picktwo",
	);
	const defaultLength =
		hasDrawnExample ||
		(visitSelection.row.dataset.area === "all" && params.has(PARAM.signal))
			? readQuizOffer(capacity).length
			: catalogue.review.length;
	const special = findReviewQuestion(candidates, {
		example: catalogue.reviewCases[frozen],
		state: frozen,
	});
	const { questions, length, position } = arrangeReviewQuestions({
		candidates,
		special,
		length: resolveReviewLength(requested, {
			fallback: defaultLength,
			minimum: REVIEW_ADDRESS.minimumSteps,
			maximum: REVIEW_ADDRESS.maximumSteps,
		}),
		position:
			Math.trunc(Number(params.get(PARAM.q))) ||
			(REVIEW_ADDRESS.positions[frozen] ?? REVIEW_ADDRESS.defaultPosition),
	});
	applySittingRandom(buildSeededRandom(0));
	const choiceOrders = Object.fromEntries(
		questions.map((question) => [
			question.id,
			question.choices.map((choice) => choice.id),
		]),
	);
	const signal = Number(params.get(PARAM.signal));
	const duration = readQuizOffer(capacity).durationMs;
	const remaining = RULES.signals.some((item) => item.at === signal)
		? Math.min(duration, signal * MILLISECONDS_PER_SECOND)
		: duration;
	startReviewClockHold();
	const now = readMonotonicTime();
	const shownAt = frozen === "late" ? now - remaining : now;
	startReviewSitting({
		sittingId: applyNextSittingId(),
		scope: visitSelection.row.dataset.area,
		questions,
		choiceOrders,
		rules: RULES,
		signalAt: resolveCountdownSignal,
		seconds: duration / MILLISECONDS_PER_SECOND,
		at: shownAt - (duration - remaining),
	});
	const isEnding = frozen === "end" || frozen === "summit";
	for (let index = 0; index < (isEnding ? length : position - 1); index++) {
		answerReview(
			isEnding
				? frozen === "summit" || !catalogue.review.misses.includes(index)
				: params.has(PARAM.clean) || index !== 1,
		);
		applyReview({ type: "next" });
	}
	document.title = say("site.quizTitle", {
		quiz: visitSelection.row.dataset.name,
		site: say("site.name"),
	});
	if (isEnding) {
		showEnd(report(sittingState.sitting), true);
		return;
	}
	applyReview({ type: "tick", at: shownAt });
	showQuestion(true);
	const question = controls(sittingState.sitting).question;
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
		].includes(frozen)
	) {
		const longestWrong =
			frozen === "wrong140" && findLongestWrongChoice(question);
		answerReview(
			["right", "paired-evidence", "paired-services", "sources"].includes(
				frozen,
			),
			longestWrong || undefined,
		);
		showVerdict(sittingState.sitting.results[question.id], true);
	} else if (frozen === "late") {
		consume(
			step(sittingState.sitting, { ...inputTag(), type: "tick", at: now }),
			true,
		);
	} else if (
		["picktwo", "sentencepair", "longest-pair", "longstem"].includes(frozen) &&
		controls(sittingState.sitting).required > 1
	) {
		applyReview({
			type: "pick",
			choice: question.choices.find((choice) => choice.is_right).id,
		});
		if (params.get(PARAM.picked) !== "1")
			applyReview({
				type: "pick",
				choice: question.choices.find((choice) => !choice.is_right).id,
			});
		drawPicks();
	}
	applyReview({ type: "visibility", visible: false });
	if (dialogAt === "away") pauseClockForAway();
	if (dialogAt === "leave")
		openLeave($(".masthead-small a", sittingState.liveCard));
	if (sittingState.sitting.phase === "question" && signal) {
		syncClock();
		const due = RULES.signals.find(
			(item) =>
				item.at === signal &&
				sittingState.sitting.signalsSent.includes(item.signal),
		);
		if (due) announceSignal({ signalId: due.signal, figure: due.figure });
	}
}

export function initializeReviewAddress() {
	dialogAt = params.get(PARAM.dialog);
	requestedSeconds = Number(params.get(PARAM.time));
}
