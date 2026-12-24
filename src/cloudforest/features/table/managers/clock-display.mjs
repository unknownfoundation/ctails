// Display the engine clock with the configured warning signals.
import { gameData, lanternLooks } from "../../../game-tables.mjs";
import { resolveCountdownSignal } from "../../../../shared/controls/resolve-countdown-signal.mjs";
import {
	table,
	lantern,
	findElement,
	selectElements,
} from "../../../board-page.mjs";
import { questionWindow } from "./question-window.mjs";
import {
	buildElapsedClock,
	formatClockFigure,
} from "../../../../shared/controls/clock-figure.mjs";
import {
	MILLISECONDS_PER_SECOND,
	SECONDS_PER_MINUTE,
} from "../../../../shared/consts/time.mjs";
import { answerSecondsOf } from "../engine/table.mjs";
import {
	formatWord,
	writeSpokenWord,
} from "../../../adapters/script-words.mjs";
import {
	paintElapsedClocks,
	paintQuestionClockWords,
	paintQuestionSignal,
	paintTableSignal,
} from "../views/clock-display.mjs";

let signals;
let finalTicks;
let clock;
// the signal a reading is at, as the page names it: a signal's seconds, or '0' above them all. A signal at or above
// the whole time would stand at the start of the answer, so only the signals under it count.
const NO_SIGNAL = "0";
export function paintTableClock(tablePosition) {
	const { reading, duration } = buildElapsedClock(tablePosition.activeMs, {
		showsHours: true,
	});

	paintElapsedClocks({ table, findElement, reading, duration });
}

export function paintQuestionClock(tablePosition, events) {
	if (tablePosition.answerLeftMs > 0 && !tablePosition.question?.revealed) {
		clock.total = answerSecondsOf(tablePosition.answerMs);
		clock.left = Math.ceil(
			tablePosition.answerLeftMs / MILLISECONDS_PER_SECOND,
		);
		const inFinalCount = finalTicks.includes(clock.left);
		const warning = resolveClockSignal(clock.left);
		const shown = inFinalCount ? String(finalTicks[0]) : warning;
		paintQuestionSignal(
			{ table, questionWindow, lantern, selectElements },
			{
				signal: shown,
				look: lanternLooks[shown] || "0",
				reading: formatClockFigure(clock.left),
			},
		);
		const signal = inFinalCount ? clock.left : Number(warning);
		const text = readSignalWords(signal);
		paintQuestionClockWords({
			questionWindow,
			selectElements,
			message: text || formatWord("timer.toAnswer"),
			isWarning: Boolean(text) && !inFinalCount,
		});
		if (text && events.some((event) => event.type === "signal"))
			writeSpokenWord(text);
	} else if (!tablePosition.question) {
		paintTableSignal(table, NO_SIGNAL);
	}
}

function readSignalWords(signal) {
	if (!signal) return "";
	return signal === SECONDS_PER_MINUTE
		? formatWord("timer.minutesLeft", { count: signal / SECONDS_PER_MINUTE })
		: formatWord("timer.secondsLeft", { count: signal });
}

export function startClockDisplay() {
	signals = gameData.shared.timer.signals
		.slice()
		.sort((first, second) => first - second);
	finalTicks = gameData.shared.timer.lastTicks;
	clock = { left: 0, total: 0 };
}

function resolveClockSignal(seconds) {
	const at = resolveCountdownSignal(
		seconds,
		signals.filter((signal) => signal < clock.total),
	);
	return at === undefined ? NO_SIGNAL : String(at);
}
