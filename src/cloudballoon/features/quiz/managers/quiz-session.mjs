// Translates game events into one card, the clock, verdict, report and their sounds.
import {
	readQuizElement,
	listQuizElements,
	end,
	formatWord,
	sound,
	world,
} from "../../../adapters/core.mjs";
import { CONFIRM_TWO, NEXT } from "../consts/quiz-selectors.mjs";
import { paintQuizScreen } from "../views/screen.mjs";
import { applySittingInput } from "../engine/sitting.mjs";
import {
	showTimer,
	showClockSignal,
	isClockAvailable,
	startAnswerClock,
	stopClock,
	applyClockVisibility,
} from "./answer-timer.mjs";
import {
	findVisibleMainAction,
	bindPageMainAction,
} from "../../../../shared/keyboard/keyboard.mjs";
import { bindQuizFlight, flight } from "./quiz-flight.mjs";
import { readMonotonicTime } from "../../../adapters/browser-time.mjs";
import { writeQuizDestination } from "../adapters/quiz-input.mjs";
import { answerHistory } from "./quiz-visit.mjs";
import { showCurrentPicks, showQuestion } from "./question-controls.mjs";
import { showVerdict } from "./verdict-presentation.mjs";
import { showEnd } from "./report-presentation.mjs";
import { buildSittingReport } from "../engine/sitting-report.mjs";
import { buildShuffledChoiceOrders } from "../engine/draw-questions.mjs";
import {
	applySitting,
	bindQuestionList,
	buildInputTag,
	sittingState,
	hasActiveSitting,
	isReviewClockHeld,
	stopReviewClockHold,
	stopSitting,
} from "./sitting-state.mjs";

export function applyQuizInput(input) {
	if (!hasActiveSitting()) return;
	const at = readMonotonicTime();
	if (isReviewClockHeld()) {
		stopReviewClockHold();
		applySitting(
			applySittingInput(sittingState.sitting, {
				...buildInputTag(),
				type: "visibility",
				visible: isClockAvailable(),
				at,
			}).state,
		);
		startAnswerClock();
	}
	applySittingTransition(
		applySittingInput(sittingState.sitting, {
			...buildInputTag(),
			at,
			...input,
		}),
	);
}

export function applySittingTransition(transition, isQuiet = false) {
	applySitting(transition.state);
	const departure = transition.events.find((event) => event.type === "left");
	if (departure) {
		stopClock();
		writeQuizDestination(departure.destination);
		return;
	}
	for (const event of transition.events) {
		switch (event.type) {
			case "started":
			case "retryStarted":
				break; // questionOpened draws the first card of either round.
			case "answered":
				if (
					!isQuiet &&
					event.right &&
					sittingState.sitting.sittingId !== sittingState.reviewSittingId
				)
					answerHistory.saveAnsweredId(event.area, event.id);
				break;
			case "questionOpened":
				showQuestion(isQuiet);
				break;
			case "picksChanged":
				showCurrentPicks();
				break;
			case "timeSignal":
				if (!isQuiet) showClockSignal(event);
				break;
			case "timeUp":
				if (!isQuiet) sound.play("late");
				break;
			case "verdict":
				showVerdict(event, isQuiet);
				break;
			case "ended":
				showEnd(event, isQuiet);
				break;
			case "againAsked":
				begin(event.n);
				break;
			default:
				throw new Error(`Unknown quiz event ${event.type}`);
		}
	}
	if (sittingState.sitting?.phase === "question") showTimer();
}

function onReturnToQuizHome(event) {
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	event.preventDefault();
	stopClock();
	stopSitting();
	paintQuizScreen(world, "home");
	flight.showInitialScore();
	document.title = formatWord("site.name");
	window.scrollTo({ top: 0 });
	readQuizElement("#home-heading").focus({ preventScroll: true });
}

let begin;

export function bindQuizSession(beginCallback, operations) {
	begin = beginCallback;
	bindQuizFlight(operations);
	bindQuestionList();
	bindPageMainAction(() => {
		if (sittingState.sitting?.phase === "report")
			return findVisibleMainAction(end);
		return sittingState.liveCard?.querySelector(
			`:is(${NEXT}, ${CONFIRM_TWO}):not([hidden])`,
		);
	});
	flight.bindScoreFlightEndings();
	document.addEventListener("visibilitychange", applyClockVisibility);
	readQuizElement(".retry", end).addEventListener("click", () => {
		const missed = buildSittingReport(sittingState.sitting).missed.map((miss) =>
			sittingState.sitting.questions.find(
				(question) => question.id === miss.id,
			),
		);
		applyQuizInput({
			type: "retry",
			choiceOrders: buildShuffledChoiceOrders(missed, sittingState.random),
		});
	});
	for (const button of listQuizElements(".again", end)) {
		button.addEventListener("click", () => applyQuizInput({ type: "again" }));
	}
	for (const link of listQuizElements(
		".other-quizzes, .masthead-small a",
		end,
	)) {
		link.addEventListener("click", onReturnToQuizHome);
	}
}
