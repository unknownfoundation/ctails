export const runningClock = {
	read: () => performance.now(),
	schedule: (callback, duration) => setInterval(callback, duration),
	clear: (interval) => clearInterval(interval),
};

let clock = runningClock;

export const bindBrowserClock = (source) => {
	clock = source;
};

export const readMonotonicTime = () => clock.read();

export const isTabHidden = () => document.hidden;

export const scheduleClockInterval = (callback, duration) =>
	clock.schedule(callback, duration);

export const clearClockInterval = (interval) => clock.clear(interval);

export const scheduleFrame = (callback) => requestAnimationFrame(callback);
