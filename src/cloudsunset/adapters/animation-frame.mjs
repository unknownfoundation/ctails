// Schedule presentation work on the next browser frame.
export const scheduleFrame = (draw, browser = globalThis) =>
	browser.requestAnimationFrame(draw);
