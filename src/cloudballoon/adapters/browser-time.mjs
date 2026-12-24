export const readMonotonicTime = () => performance.now();
export const isTabHidden = () => document.hidden;
export const startInterval = (callback, duration) =>
	setInterval(callback, duration);
export const stopInterval = (interval) => clearInterval(interval);
export const scheduleFrame = (callback) => requestAnimationFrame(callback);
