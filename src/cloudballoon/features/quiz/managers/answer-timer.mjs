// Ticks carry the current input tag so the engine can settle the answer clock.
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
	scheduleClockInterval,
	clearClockInterval,
} from "../../../adapters/browser-time.mjs";
import { buildQuizElement } from "../adapters/quiz-input.mjs";
import { hasOpenDialog } from "./dialog-state.mjs";
import {
	buildInputTag,
	sittingState,
	hasActiveSitting,
	isReviewClockHeld,
} from "./sitting-state.mjs";
import {
	readQuizElement,
	rules,
	readDurationMilliseconds,
	writeWord,
	formatWord,
} from "../../../adapters/core.mjs";
import {
	STEM,
	TIMER,
	SIGNAL_LOG,
	AWAY_DIALOG_ID,
} from "../consts/quiz-selectors.mjs";
import { readReducedMotion } from "../../../../shared/motion/motion.mjs";
let isAway = false;
let clockInterval = null;
const pendingSignals = [];
export function clearPendingSignals() {
	pendingSignals.length = 0;
}
export function isClockAvailable() {
	return !(isTabHidden() || isAway || hasOpenDialog());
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
	clearClockInterval(clockInterval);
	clockInterval = null;
}
export function startAnswerClock() {
	stopClock();
	if (
		sittingState.sitting?.phase !== "question" ||
		!isClockAvailable() ||
		isReviewClockHeld()
	)
		return;
	const tag = buildInputTag();
	clockInterval = scheduleClockInterval(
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
		paintClockSignal({
			log: readQuizElement(SIGNAL_LOG),
			signal: { word, figure: event.figure },
			writeWord,
			makeElement: buildQuizElement,
		});
	}
}
export function applyClockState() {
	if (!hasActiveSitting()) return;
	if (
		isAway &&
		!isTabHidden() &&
		!hasOpenDialog() &&
		sittingState.sitting.phase === "question"
	) {
		showDialog(AWAY_DIALOG_ID, readQuizElement(STEM, sittingState.liveCard));
		return;
	}
	applyQuizInput({ type: "visibility", visible: isClockAvailable() });
	startAnswerClock();
	showPendingSignals();
}

let applyQuizInput, showDialog;

export function bindQuizClock(dispatchCallback, openDialogCallback) {
	applyQuizInput = dispatchCallback;
	showDialog = openDialogCallback;
}

export function showTimerBar(timer, sitting, browser = globalThis) {
	const { remainingMs: remainingMilliseconds, isRunning, phase } = sitting;
	paintTimerBar(timer, {
		left: remainingMilliseconds / readSittingDuration(sitting),
		duration: remainingMilliseconds,
		isRunning:
			isRunning &&
			phase === "question" &&
			Boolean(remainingMilliseconds) &&
			!readReducedMotion(browser),
	});
}

export function showTimer() {
	const timer = readQuizElement(TIMER, sittingState.liveCard);
	const { secondsLeft, signal } = buildQuestionControls(sittingState.sitting);
	timer.dataset.signal = signal;
	showTimerBar(timer, sittingState.sitting);
	paintTimerReading(timer, formatTimerClock(secondsLeft, formatWord));
}
