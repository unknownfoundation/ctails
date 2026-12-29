// A prepared screen shows one instant. Every act of the reader asks for the time, so once the screen is ready the first reading sets this clock going from that instant.
export const buildStandingClock = (running) => {
	const instant = running.read();
	let isStartScheduled = false,
		startedAt = null,
		withheld = null,
		interval = null;

	const start = () => {
		startedAt = running.read();
		if (withheld) interval = running.schedule(...withheld);
		withheld = null;
	};

	return {
		read() {
			if (isStartScheduled && startedAt === null) start();
			return startedAt === null
				? instant
				: instant + running.read() - startedAt;
		},
		schedule(callback, duration) {
			if (startedAt === null) withheld = [callback, duration];
			else interval = running.schedule(callback, duration);
		},
		clear() {
			withheld = null;
			running.clear(interval);
		},
		scheduleStart() {
			isStartScheduled = true;
		},
	};
};
