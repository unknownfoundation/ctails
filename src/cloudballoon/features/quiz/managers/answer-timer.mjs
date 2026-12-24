// The engine settles a monotonic instant on each input. Only the display ticks.
import {
	formatTimerClock,
	paintTimerBar,
	paintTimerReading,
	paintClockSignal,
} from "../views/timer-bar.mjs";
import {
	buildQuestionControls,
	readSittingDuration,
} from "../engine/sitting.mjs";
import {
	isTabHidden,
	startInterval,
	stopInterval,
} from "../../../adapters/browser-time.mjs";
import { buildQuizElement } from "../adapters/quiz-input.mjs";
import { dialogState } from "./dialog-state.mjs";
import { buildInputTag, sittingState } from "./sitting-state.mjs";
import {
	findElement,
	rules,
	readDurationMilliseconds,
	writeWord,
	formatWord,
} from "../../../adapters/core.mjs";
import { STEM, TIMER, SIGNAL_LOG } from "../consts/quiz-selectors.mjs";
let isAway = false;
let clockInterval = null;
const pendingSignals = [];
export function clearPendingSignals() {
	pendingSignals.length = 0;
}
export function isClockAvailable() {
	return !isTabHidden() && !isAway && !dialogState.dialog;
}
export function isClockAway() {
	return isAway;
}
export function applyClockReturn() {
	isAway = false;
}
export function stopClockForAbsence() {
	isAway = true;
	applyClockState();
}
export function applyClockVisibility() {
	if (sittingState.sitting?.phase !== "question") return;
	if (isTabHidden()) isAway = true;
	applyClockState();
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
		!isClockAvailable() ||
		sittingState.isReviewClockHeld
	)
		return;
	const tag = buildInputTag();
	clockInterval = startInterval(
		() => applyQuizInput({ ...tag, type: "tick" }),
		readDurationMilliseconds("--clock-tick"),
	);
}
export function showClockSignal(event) {
	pendingSignals.push(event);
	showPendingSignals();
}
function showPendingSignals() {
	if (!isClockAvailable()) return;
	for (const event of pendingSignals.splice(0)) {
		const word = rules.signals.find(
			({ signal }) => signal === event.signalId,
		)?.word;
		paintClockSignal(
			findElement(SIGNAL_LOG),
			{ word, figure: event.figure },
			writeWord,
			buildQuizElement,
		);
	}
}
export function applyClockState() {
	if (!sittingState.sitting) return;
	if (
		isAway &&
		!isTabHidden() &&
		!dialogState.dialog &&
		sittingState.sitting.phase === "question"
	) {
		showDialog("d-away", findElement(STEM, sittingState.liveCard));
		return;
	}
	applyQuizInput({ type: "visibility", visible: isClockAvailable() });
	runClock();
	showPendingSignals();
}

let applyQuizInput, showDialog;

export function bindQuizClock(dispatchCallback, openDialogCallback) {
	applyQuizInput = dispatchCallback;
	showDialog = openDialogCallback;
}

export function runBar(timer, sitting) {
	const { remainingMs: remainingMilliseconds, isRunning, phase } = sitting;
	paintTimerBar(timer, {
		left: remainingMilliseconds / readSittingDuration(sitting),
		duration: remainingMilliseconds,
		isRunning:
			isRunning && phase === "question" && Boolean(remainingMilliseconds),
	});
}

export function drawTimer() {
	const timer = findElement(TIMER, sittingState.liveCard);
	const { secondsLeft, signal } = buildQuestionControls(sittingState.sitting);
	timer.dataset.signal = signal;
	runBar(timer, sittingState.sitting);
	paintTimerReading(timer, formatTimerClock(secondsLeft, formatWord));
}
