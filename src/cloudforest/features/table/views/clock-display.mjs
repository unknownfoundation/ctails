import {
	CLOCK_FIGURE,
	GAME_ELAPSED_CLASS,
	PAUSE_CLOCK_CLASS,
	TIMER_WORD_CLASS,
	TITLE_CLASS,
} from "../consts/table-markup.mjs";

const paintElapsed = (time, reading, duration) => {
	if (time.textContent === reading) return;
	time.textContent = reading;
	time.dateTime = duration;
};

export const paintElapsedClocks = ({
	table,
	findElement,
	reading,
	duration,
}) => {
	paintElapsed(
		findElement(`.${TITLE_CLASS} .${GAME_ELAPSED_CLASS}`, table),
		reading,
		duration,
	);
	paintElapsed(
		findElement(`.${PAUSE_CLOCK_CLASS} .${GAME_ELAPSED_CLASS}`, table),
		reading,
		duration,
	);
};

export const paintTableSignal = (table, signal, look = "0") => {
	table.dataset.signal = signal;
	table.dataset.look = look;
};

export const paintQuestionSignal = (
	{ table, questionWindow, lantern, selectElements },
	{ signal, look, reading },
) => {
	paintTableSignal(table, signal, look);
	questionWindow.dataset.signal = signal;
	questionWindow.dataset.look = look;
	lantern.dataset.look = look;
	for (const element of selectElements(CLOCK_FIGURE, questionWindow)) {
		element.textContent = reading;
	}
};

export const paintQuestionClockWords = ({
	questionWindow,
	selectElements,
	message,
	isWarning,
}) => {
	for (const element of selectElements(
		`.${TIMER_WORD_CLASS}`,
		questionWindow,
	)) {
		element.removeAttribute("aria-live");
		if (element.textContent !== message) element.textContent = message;
		element.classList.toggle("signal-word", isWarning);
	}
};
