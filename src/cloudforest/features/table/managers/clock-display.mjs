// The engine supplies the remaining time and the warning thresholds.
import { gameData, LANTERN_LOOKS } from "../../../game-tables.mjs";
import { resolveCountdownSignal } from "../../../../shared/controls/resolve-countdown-signal.mjs";
import { table, lantern, $, $$ } from "../../../board-page.mjs";
import { questionWindow } from "./question-window.mjs";
import {
	buildElapsedClock,
	formatClockFigure,
	SECONDS_PER_MINUTE,
} from "../../../../shared/controls/clock-figure.mjs";
import { MILLISECONDS_PER_SECOND } from "../../../../shared/consts/time.mjs";
import { answerSecondsOf } from "../engine/table.mjs";
import { word, tell } from "../../../adapters/script-words.mjs";
import {
	paintElapsedClocks,
	paintQuestionClockWords,
	paintQuestionSignal,
	paintTableSignal,
} from "../views/clock-display.mjs";

let SIGNALS;
let FINAL_TICKS;
let clock;
// the signal a reading is at, as the page names it: a signal's seconds, or '0' above them all. A signal at or above
// the whole time would stand at the start of the answer, so only the signals under it count.
const NO_SIGNAL = "0";
export function paintTableClock(t) {
	const { reading, duration } = buildElapsedClock(t.activeMs, {
		showsHours: true,
	});

	paintElapsedClocks(table, $, reading, duration);
}

export function paintQuestionClock(t, events) {
	if (t.answerLeftMs > 0 && !t.question?.revealed) {
		clock.total = answerSecondsOf(t.answerMs);
		clock.left = Math.ceil(t.answerLeftMs / MILLISECONDS_PER_SECOND);
		const inFinalCount = FINAL_TICKS.includes(clock.left);
		const warning = signalOf(clock.left);
		const shown = inFinalCount ? String(FINAL_TICKS[0]) : warning;
		paintQuestionSignal(
			{ table, questionWindow, lantern, $$ },
			{
				signal: shown,
				look: LANTERN_LOOKS[shown] || "0",
				reading: formatClockFigure(clock.left),
			},
		);
		const signal = inFinalCount ? clock.left : Number(warning);
		const text = readSignalWords(signal);
		paintQuestionClockWords(
			questionWindow,
			$$,
			text || word("timer.toAnswer"),
			!!text && !inFinalCount,
		);
		if (text && events.some((e) => e.type === "signal")) tell(text);
	} else if (!t.question) {
		paintTableSignal(table, NO_SIGNAL);
	}
}

function readSignalWords(signal) {
	if (!signal) return "";
	return signal === SECONDS_PER_MINUTE
		? word("timer.minutesLeft", { count: signal / SECONDS_PER_MINUTE })
		: word("timer.secondsLeft", { count: signal });
}

export function initializeClockDisplay() {
	SIGNALS = gameData.shared.timer.signals.slice().sort((a, b) => a - b);
	FINAL_TICKS = gameData.shared.timer.lastTicks;
	clock = { left: 0, total: 0 };
}

function signalOf(s) {
	const at = resolveCountdownSignal(
		s,
		SIGNALS.filter((signal) => signal < clock.total),
	);
	return at === undefined ? NO_SIGNAL : String(at);
}
