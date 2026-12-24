// The scene's browser reads and animation listeners.
const SUN_DISC = ".sun-disc";
const HERO_HERON = ".hero-heron";

export const readSunDisc = (browser = globalThis) =>
	browser.document.querySelector(SUN_DISC);
export const readHeroHeron = (browser = globalThis) =>
	browser.document.querySelector(HERO_HERON);
export const readSceneStage = (browser = globalThis) =>
	browser.document.querySelector(".sky-stage");
export const readMastheadLogo = (browser = globalThis) =>
	browser.document.querySelector(".masthead-large .masthead-logo");
export const readSceneRoot = (browser = globalThis) =>
	browser.document.documentElement;
export const isAnimated = (disc, browser = globalThis) =>
	browser.getComputedStyle(disc).animationName !== "none";
export const hasVisibilityObserver = (browser = globalThis) =>
	"IntersectionObserver" in browser.window;
export const schedulePeck = (peck, delay, browser = globalThis) =>
	browser.window.setTimeout(peck, delay);
export const readBounds = (drawing) => drawing.getBoundingClientRect();
export const bindDrawingPress = (drawing, onPress) =>
	drawing.addEventListener("click", onPress);
export const bindDrawingEnd = (drawing, onEnd, options) =>
	drawing.addEventListener("animationend", onEnd, options);

export const bindSceneAttributeChange = ({
	root,
	attribute,
	onChange,
	browser = globalThis,
}) =>
	new browser.MutationObserver(onChange).observe(root, {
		attributes: true,
		attributeFilter: [attribute],
	});

export function bindSceneVisibility({
	targets,
	onEntries,
	settings,
	browser = globalThis,
}) {
	const observer = new browser.IntersectionObserver(onEntries, settings);
	for (const target of targets) observer.observe(target);
}
