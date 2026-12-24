import { readScreenCondition } from "../adapters/screen.mjs";

/** @type {WeakMap<Window, {element: Element, options: ScrollIntoViewOptions, stop: () => void}>} */
const activeScrolls = new WeakMap();
const fadeFields = new Set([
	"opacity",
	"visibility",
	"offset",
	"computedOffset",
	"easing",
	"composite",
]);

// The stylesheet resolves the system preference before scripts start, including on pages without scripts.
/** @param {Window} [view] */
export const readReducedMotion = (
	view = /** @type {Window & typeof globalThis} */ (globalThis),
) =>
	view
		.getComputedStyle(view.document.documentElement)
		.getPropertyValue("--motion-preference")
		.trim() === "reduce";

/** @param {Animation} animation */
const applyReducedAnimation = (animation) => {
	const effect = /** @type {KeyframeEffect | null} */ (animation.effect);
	if (!effect) return;
	const { iterations = 1 } = effect.getTiming();
	const frames = effect.getKeyframes();
	const fields = new Set(frames.flatMap(Object.keys));
	const moves = [...fields].some(
		(field) =>
			!fadeFields.has(field) &&
			(frames.length === 1 ||
				new Set(frames.map((frame) => frame[field])).size > 1),
	);
	if (iterations === Infinity) {
		effect.updateTiming({ iterations: 1 });
		animation.finish();
	} else if (moves || iterations > 1) animation.finish();
};

/**
 * @param {Window & typeof globalThis} [view]
 * @param {() => void} [onReduced]
 */
export const bindMotionPreference = (
	view = /** @type {Window & typeof globalThis} */ (globalThis),
	onReduced = () => {},
) => {
	const preference = readScreenCondition("--condition-reduced-motion", view);
	preference.addEventListener("change", () => {
		if (!readReducedMotion(view)) return;
		for (const animation of view.document.getAnimations()) {
			if (
				animation.playState === "running" ||
				animation.playState === "paused" ||
				animation.pending
			)
				applyReducedAnimation(animation);
		}
		const scroll = activeScrolls.get(view);
		if (scroll) {
			scroll.stop();
			scroll.element.scrollIntoView({ ...scroll.options, behavior: "instant" });
		}
		onReduced();
	});
};

/**
 * @param {Element} element
 * @param {Keyframe[] | PropertyIndexedKeyframes | null} frames
 * @param {number | KeyframeAnimationOptions} timing
 * @param {Window} [view]
 */
export const startMotionAnimation = (
	element,
	frames,
	timing,
	view = /** @type {Window} */ (element.ownerDocument.defaultView),
) => {
	const animation = element.animate(frames, timing);
	if (readReducedMotion(view)) applyReducedAnimation(animation);
	return animation;
};

/**
 * @param {Element} element
 * @param {ScrollIntoViewOptions} options
 * @param {Window} [view]
 */
export const scrollWithMotion = (
	element,
	options,
	view = /** @type {Window & typeof globalThis} */ (globalThis),
) => {
	activeScrolls.get(view)?.stop();
	if (options.behavior !== "smooth") {
		element.scrollIntoView(options);
		return;
	}
	if (readReducedMotion(view)) {
		element.scrollIntoView({ ...options, behavior: "instant" });
		return;
	}
	const listeners = new AbortController();
	const stop = () => {
		listeners.abort();
		activeScrolls.delete(view);
	};
	activeScrolls.set(view, { element, options, stop });
	const once = { once: true, signal: listeners.signal };
	view.document.addEventListener("scrollend", stop, once);
	for (const event of ["pointerdown", "wheel", "keydown", "touchstart"])
		view.document.addEventListener(event, stop, once);
	element.scrollIntoView(options);
};
