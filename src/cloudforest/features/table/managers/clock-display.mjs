// Display the engine clock with the configured warning signals.

import {
	MILLISECONDS_PER_SECOND,
	SECONDS_PER_MINUTE,
} from "../../../../shared/consts/time.mjs";
import {
	buildElapsedClock,
	formatClockFigure,
} from "../../../../shared/controls/clock-figure.mjs";
import { resolveCountdownSignal } from "../../../../shared/controls/resolve-countdown-signal.mjs";
import {
	findElement,
	lantern,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { writeSpokenWord } from "../../../adapters/script-words.mjs";
import { EVENT_SIGNAL } from "../../../consts/game-vocabulary.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { calculateAnswerSeconds } from "../engine/table-time.mjs";
import {
	paintElapsedClocks,
	paintQuestionClockWords,
	paintQuestionSignal,
	paintTableSignal,
} from "../views/clock-display.mjs";
import { questionWindow } from "./question-window.mjs";

let signals;

let finalTicks;

let clock;

// the signal a reading is at, as the page names it: a signal's seconds, or '0' above them all. A signal at or above
// the whole time would stand at the start of the answer, so only the signals under it count.
const NO_SIGNAL = "0";

const warningLooks = ["3", "2", "1"];

const findLanternLook = (warning, inFinalCount) => {
	if (inFinalCount) return warningLooks[0];
	if (warning === NO_SIGNAL) return NO_SIGNAL;
	if (signals.length === 1) return warningLooks[1];
	const index = signals.indexOf(Number(warning));
	return warningLooks[Math.min(index, warningLooks.length - 1)];
};

const readSignalWords = (signal) => {
	if (!signal) return "";
	return signal === SECONDS_PER_MINUTE
		? formatWord("timer.minutesLeft", { count: signal / SECONDS_PER_MINUTE })
		: formatWord("timer.secondsLeft", { count: signal });
};

const resolveClockSignal = (seconds) => {
	const at = resolveCountdownSignal(
		seconds,
		signals.filter((signal) => signal < clock.total),
	);
	return at === undefined ? NO_SIGNAL : String(at);
};

export const applyTableClock = (tablePosition) => {
	const { reading, duration } = buildElapsedClock(tablePosition.activeMs, {
		showsHours: true,
	});

	paintElapsedClocks({ table, findElement, reading, duration });
};

export const applyQuestionClock = (tablePosition, events) => {
	if (tablePosition.answerLeftMs > 0) {
		clock.total = calculateAnswerSeconds(tablePosition.answerMs);
		// Keep one second on display until the clock reaches zero.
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
				look: findLanternLook(warning, inFinalCount),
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
		if (text && events.some((event) => event.type === EVENT_SIGNAL))
			writeSpokenWord(text);
	} else if (!tablePosition.question) {
		paintTableSignal(table, NO_SIGNAL);
	}
};

export const startClockDisplay = () => {
	signals = gameData.shared.timer.signals
		.slice()
		.sort((first, second) => first - second);
	finalTicks = gameData.shared.timer.lastTicks;
	clock = { left: 0, total: 0 };
};
