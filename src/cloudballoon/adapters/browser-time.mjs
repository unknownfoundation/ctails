export const readMonotonicTime = () => performance.now();

export const isTabHidden = () => document.hidden;

export const scheduleClockInterval = (callback, duration) =>
	setInterval(callback, duration);

export const clearClockInterval = (interval) => clearInterval(interval);

export const scheduleFrame = (callback) => requestAnimationFrame(callback);
