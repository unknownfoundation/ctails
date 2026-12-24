import { CLOCK_FIGURE } from "../consts/table-markup.mjs";

export function paintElapsedClocks(table, findElement, reading, duration) {
	paintElapsed(findElement(".title .game-elapsed", table), reading, duration);
	paintElapsed(
		findElement(".pause-clock .game-elapsed", table),
		reading,
		duration,
	);
}

function paintElapsed(time, reading, duration) {
	if (time.textContent === reading) return;
	time.textContent = reading;
	time.dateTime = duration;
}

export const paintTableSignal = (table, signal) => {
	table.dataset.signal = signal;
};

export function paintQuestionSignal(
	{ table, questionWindow, lantern, selectElements },
	{ signal, look, reading },
) {
	paintTableSignal(table, signal);
	if (questionWindow) questionWindow.dataset.signal = signal;
	if (lantern) lantern.dataset.look = look;
	if (questionWindow)
		selectElements(CLOCK_FIGURE, questionWindow).forEach((element) => {
			element.textContent = reading;
		});
}

export function paintQuestionClockWords(
	questionWindow,
	selectElements,
	message,
	isWarning,
) {
	selectElements(".timer-word", questionWindow).forEach((element) => {
		element.removeAttribute("aria-live");
		if (element.textContent !== message) element.textContent = message;
		element.classList.toggle("signal-word", isWarning);
	});
}
