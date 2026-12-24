// The timer presents the engine clock and its chosen countdown signal.
// The bar stands where the quiz's own clock says (the time left over the time given), then, while that clock runs,
// runs down to nothing in one straight transition over the time left. Each draw starts the run again from the clock's
// value, so a pause, a new question or a return from the background leaves no jump; the clock stays the
// only source, and the browser only draws between its readings.
export const paintTimerBar = (timer, { left, duration, isRunning }) => {
	timer.style.setProperty("--run", 0);
	timer.style.setProperty("--left", left);
	if (!isRunning) return;
	const _layoutWidth = timer.offsetWidth;
	timer.style.setProperty("--run", duration);
	timer.style.setProperty("--left", 0);
};

export const paintTimerReading = (timer, figure) => {
	timer.querySelector(".timer-figure").textContent = figure;
};

export const paintClockSignal = ({
	log,
	signal: { word, figure },
	writeWord,
	makeElement,
}) => {
	const line = makeElement("span");
	writeWord(line, word, { n: figure });
	log.append(line, " ");
};

export const paintEmptyClockSignals = (log) => {
	log.replaceChildren();
};
