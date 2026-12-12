// The engine settles a monotonic instant on each input. Only the display ticks.
import { clockFigure, paintTimerBar } from "../views/timer-bar.mjs";
import { controls } from "../../../engine/sitting.mjs";
import { dialogState } from "./dialog-state.mjs";
import { inputTag, sittingState } from "./sitting-state.mjs";
import {
	$,
	SIGNAL_LOG,
	STEM,
	TIMER,
	readDurationMs,
	put,
	say,
} from "../../../adapters/core.mjs";
let isAway = false;
const SIGNAL_WORDS = {
	60: "timer.oneMinuteLeft",
	30: "timer.thirtySecondsLeft",
	10: "timer.tenSecondsLeft",
};
let clockInterval = null;
const pendingSignals = [];
export function withdrawSignals() {
	pendingSignals.length = 0;
}
export function clockAvailable() {
	return !document.hidden && !isAway && !dialogState.dialog;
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
	if (document.hidden) isAway = true;
	syncClock();
	if (sittingState.sitting.phase !== "question") isAway = false;
}
export function stopClock() {
	clearInterval(clockInterval);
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
	clockInterval = setInterval(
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
		const line = document.createElement("span");
		put(line, SIGNAL_WORDS[event.signalId], { n: event.figure });
		$(SIGNAL_LOG).append(line, " ");
	}
}
export function syncClock() {
	if (!sittingState.sitting) return;
	if (
		isAway &&
		!document.hidden &&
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
	const { remainingMs, durationMs, runningSince, phase } = sitting;
	paintTimerBar(timer, {
		left: remainingMs / durationMs,
		duration: remainingMs,
		isRunning:
			runningSince !== null && phase === "question" && Boolean(remainingMs),
	});
}

export function drawTimer() {
	const timer = $(TIMER, sittingState.liveCard);
	const { secondsLeft, signal } = controls(sittingState.sitting);
	timer.dataset.signal = signal;
	runBar(timer, sittingState.sitting);
	$(".timer-fig", timer).textContent = clockFigure(secondsLeft, say);
}
