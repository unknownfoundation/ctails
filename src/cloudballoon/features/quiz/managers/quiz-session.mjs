// Translates game events into one card, the clock, verdict, report and their sounds.

import {
	bindPageMainAction,
	findVisibleMainAction,
} from "../../../../shared/keyboard/keyboard.mjs";
import { readMonotonicTime } from "../../../adapters/browser-time.mjs";
import {
	end,
	focusQuizHeading,
	scrollQuizToTop,
	writeQuizTitle,
	listQuizElements,
	readQuizElement,
	world,
} from "../../../adapters/page-elements.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { sound } from "../../../adapters/sound-cues.mjs";
import {
	isPlainClick,
	writeQuizDestination,
} from "../../../adapters/address.mjs";
import {
	CONFIRM_TWO,
	LINK_WITH_ADDRESS,
	NEXT,
} from "../consts/quiz-selectors.mjs";
import { QUESTION_PHASE, REPORT_PHASE } from "../consts/sitting-phase.mjs";
import { buildShuffledChoiceOrders } from "../engine/draw-questions.mjs";
import { applySittingInput } from "../engine/sitting.mjs";
import { buildSittingReport } from "../engine/sitting-report.mjs";
import { paintQuizScreen } from "../views/screen.mjs";
import {
	applyClockVisibility,
	isClockAvailable,
	showClockSignal,
	showTimer,
	startAnswerClock,
	stopClock,
} from "./answer-timer.mjs";
import { showCurrentPicks, showQuestion } from "./question-controls.mjs";
import { bindQuizFlight, flight } from "./quiz-flight.mjs";
import { answerHistory } from "./quiz-visit.mjs";
import { showEnd } from "./report-presentation.mjs";
import {
	applySitting,
	bindQuestionList,
	buildInputTag,
	hasActiveSitting,
	isReviewClockHeld,
	sittingState,
	stopReviewClockHold,
	stopSitting,
} from "./sitting-state.mjs";
import { showVerdict } from "./verdict-presentation.mjs";

let begin;

const onReturnToQuizHome = (event) => {
	if (!isPlainClick(event)) return;
	event.preventDefault();
	stopClock();
	stopSitting();
	paintQuizScreen(world, "home");
	flight.showInitialScore();
	writeQuizTitle(formatWord("site.name"));
	scrollQuizToTop();
	focusQuizHeading(readQuizElement("#home-heading"));
};

export const applySittingTransition = (transition, isQuiet = false) => {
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
				begin(event.questionCount);
				break;
			default:
				throw new Error(`Unknown quiz event ${event.type}`);
		}
	}
	if (sittingState.sitting.phase === QUESTION_PHASE) showTimer();
};

export const applyQuizInput = (input) => {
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
};

export const bindQuizSession = (beginCallback, operations, isMastheadLink) => {
	begin = beginCallback;
	bindQuizFlight(operations);
	bindQuestionList();
	bindPageMainAction(() => {
		if (sittingState.sitting?.phase === REPORT_PHASE)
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
	for (const link of listQuizElements(LINK_WITH_ADDRESS, end).filter(
		(candidate) =>
			candidate.matches(".other-quizzes") || isMastheadLink(candidate),
	)) {
		link.addEventListener("click", onReturnToQuizHome);
	}
};
