import conditions from "../tokens/conditions.tokens.mjs";

export const readViewportWidth = (view = window) => view.innerWidth;

export const readViewportHeight = (view = window) => view.innerHeight;

export const bindViewportResize = (paint, view = window) =>
	view.addEventListener("resize", paint);

export const hasReducedMotionPreference = (condition, view = window) =>
	view.matchMedia(condition).matches;

export const readScreenCondition = (name, view = window) => {
	const condition = conditions.items
		.flatMap(({ tokens }) => tokens)
		.find((token) => token.name === name);
	if (!condition) throw new RangeError(`Unknown screen condition: ${name}`);
	return view.matchMedia(condition.$value);
};

export const isPageScrollable = (root) => root.scrollHeight > root.clientHeight;
