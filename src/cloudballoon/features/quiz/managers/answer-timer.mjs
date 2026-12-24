// The engine settles a monotonic instant on each input. Only the display ticks.
import {
	clockFigure,
	paintTimerBar,
	paintTimerReading,
	paintClockSignal,
} from "../views/timer-bar.mjs";
import { controls, readSittingDuration } from "../engine/sitting.mjs";
import {
	isTabHidden,
	startInterval,
	stopInterval,
} from "../../../adapters/browser-time.mjs";
import { makeQuizElement } from "../adapters/quiz-input.mjs";
import { dialogState } from "./dialog-state.mjs";
import { inputTag, sittingState } from "./sitting-state.mjs";
import { $, RULES, readDurationMs, put, say } from "../../../adapters/core.mjs";
import { STEM, TIMER, SIGNAL_LOG } from "../consts/quiz-selectors.mjs";
let isAway = false;
let clockInterval = null;
const pendingSignals = [];
export function withdrawSignals() {
	pendingSignals.length = 0;
}
export function clockAvailable() {
	return !isTabHidden() && !isAway && !dialogState.dialog;
}
export function isClockAway() {
	return isAway;
}
export function acknowledgeClockReturn() {
	isAway = false;
}
export function pauseClockForAway() {
	isAway = true;
	syncClock();
}
export function syncClockForVisibility() {
	if (sittingState.sitting?.phase !== "question") return;
	if (isTabHidden()) isAway = true;
	syncClock();
	if (sittingState.sitting.phase !== "question") isAway = false;
}
export function stopClock() {
	stopInterval(clockInterval);
	clockInterval = null;
}
export function runClock() {
	stopClock();
	if (
		sittingState.sitting?.phase !== "question" ||
		!clockAvailable() ||
		sittingState.isReviewClockHeld
	)
		return;
	const tag = inputTag();
	clockInterval = startInterval(
		() => dispatch({ ...tag, type: "tick" }),
		readDurationMs("--clock-tick"),
	);
}
export function announceSignal(event) {
	pendingSignals.push(event);
	flushSignals();
}
function flushSignals() {
	if (!clockAvailable()) return;
	for (const event of pendingSignals.splice(0)) {
		const word = RULES.signals.find(
			({ signal }) => signal === event.signalId,
		)?.word;
		paintClockSignal(
			$(SIGNAL_LOG),
			{ word, figure: event.figure },
			put,
			makeQuizElement,
		);
	}
}
export function syncClock() {
	if (!sittingState.sitting) return;
	if (
		isAway &&
		!isTabHidden() &&
		!dialogState.dialog &&
		sittingState.sitting.phase === "question"
	) {
		openDialog("d-away", $(STEM, sittingState.liveCard));
		return;
	}
	dispatch({ type: "visibility", visible: clockAvailable() });
	runClock();
	flushSignals();
}

let dispatch, openDialog;

export function connectQuizClock(dispatchCallback, openDialogCallback) {
	dispatch = dispatchCallback;
	openDialog = openDialogCallback;
}

export function runBar(timer, sitting) {
	const { remainingMs, isRunning, phase } = sitting;
	paintTimerBar(timer, {
		left: remainingMs / readSittingDuration(sitting),
		duration: remainingMs,
		isRunning: isRunning && phase === "question" && Boolean(remainingMs),
	});
}

export function drawTimer() {
	const timer = $(TIMER, sittingState.liveCard);
	const { secondsLeft, signal } = controls(sittingState.sitting);
	timer.dataset.signal = signal;
	runBar(timer, sittingState.sitting);
	paintTimerReading(timer, clockFigure(secondsLeft, say));
}
