import conditions from "../tokens/conditions.tokens.mjs";

export const readViewportWidth = (view = window) => view.innerWidth;

export const readViewportHeight = (view = window) => view.innerHeight;

export const bindViewportResize = (paint, view = window) =>
	view.addEventListener("resize", paint);

export const readScreenCondition = (
	name,
	view = window,
	conditionTokens = conditions.items.flatMap(({ tokens }) => tokens),
) => {
	const condition = conditionTokens.find((token) => token.name === name);
	if (!condition) throw new RangeError(`Unknown screen condition: ${name}`);
	return view.matchMedia(condition.$value);
};

export const isPageScrollable = (root) => root.scrollHeight > root.clientHeight;

// The stylesheet resolves the system preference before scripts start, including on pages without scripts.
/** @param {Window} [view] */
export const readReducedMotion = (
	view = /** @type {Window & typeof globalThis} */ (globalThis),
) =>
	view
		.getComputedStyle(view.document.documentElement)
		.getPropertyValue("--motion-preference")
		.trim() === "reduce";
