// Ticks carry the current input tag so the engine can settle the answer clock.
import { readReducedMotion } from "../../../../shared/adapters/screen.mjs";
import {
	clearClockInterval,
	isTabHidden,
	scheduleClockInterval,
} from "../../../adapters/browser-time.mjs";
import {
	buildQuizElement,
	readQuizElement,
} from "../../../adapters/page-elements.mjs";
import {
	formatWord,
	rules,
	writeWord,
} from "../../../adapters/script-words.mjs";
import { CLOCK_TICK_MS } from "../config/answer-clock.mjs";
import {
	AWAY_DIALOG_ID,
	SIGNAL_LOG,
	STEM,
	TIMER,
} from "../consts/quiz-selectors.mjs";
import { QUESTION_PHASE } from "../consts/sitting-phase.mjs";
import { formatTimerClock } from "../engine/answer-clock.mjs";
import {
	buildQuestionControls,
	readSittingDuration,
} from "../engine/sitting.mjs";
import {
	paintClockSignal,
	paintTimerBar,
	paintTimerReading,
} from "../views/timer-bar.mjs";
import { hasOpenDialog } from "./dialog-state.mjs";
import {
	buildInputTag,
	hasActiveSitting,
	isReviewClockHeld,
	sittingState,
} from "./sitting-state.mjs";

let isAway = false;

let clockInterval = null;

const pendingSignals = [];

let applyQuizInput, showDialog;

const showTimerBar = (timer, sitting, browser = globalThis) => {
	const { remainingMs: remainingMilliseconds, isRunning } = sitting;
	paintTimerBar(timer, {
		left: remainingMilliseconds / readSittingDuration(sitting),
		duration: remainingMilliseconds,
		isRunning: isRunning && !readReducedMotion(browser),
	});
};

export const clearPendingSignals = () => {
	pendingSignals.length = 0;
};

export const isClockAvailable = () => {
	return !(isTabHidden() || isAway || hasOpenDialog());
};

const showPendingSignals = () => {
	if (!isClockAvailable()) return;
	for (const event of pendingSignals.splice(0)) {
		const word = rules.signals.find(
			({ signal }) => signal === event.signalId,
		).word;
		paintClockSignal({
			log: readQuizElement(SIGNAL_LOG),
			signal: { word, figure: event.figure },
			writeWord,
			makeElement: buildQuizElement,
		});
	}
};

export const isClockAway = () => {
	return isAway;
};

export const applyClockReturn = () => {
	isAway = false;
};

export const stopClock = () => {
	clearClockInterval(clockInterval);
	clockInterval = null;
};

export const startAnswerClock = () => {
	stopClock();
	if (
		sittingState.sitting?.phase !== QUESTION_PHASE ||
		!isClockAvailable() ||
		isReviewClockHeld()
	)
		return;
	const tag = buildInputTag();
	clockInterval = scheduleClockInterval(
		() => applyQuizInput({ ...tag, type: "tick" }),
		CLOCK_TICK_MS,
	);
};

export const showClockSignal = (event) => {
	pendingSignals.push(event);
	showPendingSignals();
};

export const applyClockState = () => {
	if (!hasActiveSitting()) return;
	if (
		isAway &&
		!isTabHidden() &&
		!hasOpenDialog() &&
		sittingState.sitting.phase === QUESTION_PHASE
	) {
		showDialog(AWAY_DIALOG_ID, readQuizElement(STEM, sittingState.liveCard));
		return;
	}
	applyQuizInput({ type: "visibility", visible: isClockAvailable() });
	startAnswerClock();
	showPendingSignals();
};

export const stopClockForAbsence = () => {
	isAway = true;
	applyClockState();
};

export const applyClockVisibility = () => {
	if (sittingState.sitting?.phase !== QUESTION_PHASE) return;
	if (isTabHidden()) isAway = true;
	applyClockState();
	if (sittingState.sitting.phase !== QUESTION_PHASE) isAway = false;
};

export const bindQuizClock = (dispatchCallback, openDialogCallback) => {
	applyQuizInput = dispatchCallback;
	showDialog = openDialogCallback;
};

export const showTimer = () => {
	const timer = readQuizElement(TIMER, sittingState.liveCard);
	const { secondsLeft, signal } = buildQuestionControls(sittingState.sitting);
	timer.dataset.signal = signal;
	showTimerBar(timer, sittingState.sitting);
	paintTimerReading(timer, formatTimerClock(secondsLeft, formatWord));
};
