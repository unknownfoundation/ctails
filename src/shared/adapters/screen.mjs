export const readViewportWidth = (view = window) => view.innerWidth;

export const readViewportHeight = (view = window) => view.innerHeight;

export const observeViewportResize = (paint, view = window) =>
	view.addEventListener("resize", paint);

export const prefersReducedMotion = (condition, view = window) =>
	view.matchMedia(condition).matches;
