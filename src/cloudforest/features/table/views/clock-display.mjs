import { CLOCK_FIGURE } from "../consts/table-markup.mjs";

export function paintElapsedClocks(table, $, reading, duration) {
	paintElapsed($(".title .game-elapsed", table), reading, duration);
	paintElapsed($(".pause-clock .game-elapsed", table), reading, duration);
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
	{ table, questionWindow, lantern, $$ },
	{ signal, look, reading },
) {
	paintTableSignal(table, signal);
	if (questionWindow) questionWindow.dataset.signal = signal;
	if (lantern) lantern.dataset.look = look;
	if (questionWindow)
		$$(CLOCK_FIGURE, questionWindow).forEach((el) => {
			el.textContent = reading;
		});
}

export function paintQuestionClockWords(
	questionWindow,
	$$,
	message,
	isWarning,
) {
	$$(".t-word", questionWindow).forEach((el) => {
		el.removeAttribute("aria-live");
		if (el.textContent !== message) el.textContent = message;
		el.classList.toggle("signal-word", isWarning);
	});
}
