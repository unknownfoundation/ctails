// Translates game events into one card, the clock, verdict, report and their sounds.
import { $, $$, end, say, sound, world } from "../../../adapters/core.mjs";
import { CONFIRM_TWO, NEXT } from "../consts/quiz-selectors.mjs";
import { paintScreen } from "../views/screen.mjs";
import { step } from "../engine/sitting.mjs";
import {
	drawTimer,
	announceSignal,
	clockAvailable,
	runClock,
	stopClock,
	syncClockForVisibility,
} from "./answer-timer.mjs";
import {
	findVisibleMainAction,
	registerPageMainAction,
} from "../../../../shared/keyboard/keyboard.mjs";
import { connectQuizFlight, flight } from "./quiz-flight.mjs";
import { readMonotonicTime } from "../../../adapters/browser-time.mjs";
import { leaveQuizPage } from "../adapters/quiz-input.mjs";
import { historyManager } from "./quiz-visit.mjs";
import { drawPicks, showQuestion } from "./question-controls.mjs";
import { showVerdict } from "./verdict-presentation.mjs";
import { showEnd } from "./report-presentation.mjs";
import { report } from "../engine/sitting-report.mjs";
import { shuffleChoices } from "../engine/draw-questions.mjs";
import {
	applySitting,
	initializeQuestionList,
	inputTag,
	sittingState,
	stopReviewClockHold,
	stopSitting,
} from "./sitting-state.mjs";

export function dispatch(input) {
	if (!sittingState.sitting) return;
	const at = readMonotonicTime();
	if (sittingState.isReviewClockHeld) {
		stopReviewClockHold();
		applySitting(
			step(sittingState.sitting, {
				...inputTag(),
				type: "visibility",
				visible: clockAvailable(),
				at,
			}).state,
		);
		runClock();
	}
	consume(step(sittingState.sitting, { ...inputTag(), at, ...input }));
}

export function consume(transition, isQuiet = false) {
	applySitting(transition.state);
	const departure = transition.events.find((event) => event.type === "left");
	if (departure) {
		stopClock();
		leaveQuizPage(departure.destination);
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
					historyManager.add(event.area, event.id);
				break;
			case "questionOpened":
				showQuestion(isQuiet);
				break;
			case "picksChanged":
				drawPicks();
				break;
			case "timeSignal":
				if (!isQuiet) announceSignal(event);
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
				throw new Error("Unknown quiz event " + event.type);
		}
	}
	if (sittingState.sitting?.phase === "question") drawTimer();
}

function returnToQuizHome(event) {
	if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
	event.preventDefault();
	stopClock();
	stopSitting();
	paintScreen(world, "home");
	flight.resetScore();
	document.title = say("site.name");
	window.scrollTo({ top: 0 });
	$("#home-h").focus({ preventScroll: true });
}

let begin;

export function bindQuizSession(beginCallback, operations) {
	begin = beginCallback;
	connectQuizFlight(operations);
	initializeQuestionList();
	registerPageMainAction(() => {
		if (sittingState.sitting?.phase === "report")
			return findVisibleMainAction(end);
		return sittingState.liveCard?.querySelector(
			`:is(${NEXT}, ${CONFIRM_TWO}):not([hidden])`,
		);
	});
	flight.bindScoreFlightEndings();
	document.addEventListener("visibilitychange", syncClockForVisibility);
	$(".retry", end).addEventListener("click", () => {
		const missed = report(sittingState.sitting).missed.map((miss) =>
			sittingState.sitting.questions.find(
				(question) => question.id === miss.id,
			),
		);
		dispatch({
			type: "retry",
			choiceOrders: shuffleChoices(missed, sittingState.random),
		});
	});
	$$(".again", end).forEach((button) => {
		button.addEventListener("click", () => dispatch({ type: "again" }));
	});
	for (const link of $$(".other-quizzes, .masthead-small a", end)) {
		link.addEventListener("click", returnToQuizHome);
	}
}
