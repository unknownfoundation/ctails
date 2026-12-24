// Bind the heron's visibility and animation events to the peck rule.
import {
	bindDrawingEnd,
	bindSceneAttributeChange,
	bindSceneVisibility,
	readHeroHeron,
	readSceneRoot,
	schedulePeck,
} from "../scene-page-adapter.mjs";
import {
	DARK_ATTRIBUTE,
	isDark,
	isFlying,
	isPecking,
	paintPeckMotion,
	paintPeckRest,
} from "../views/scene-state.mjs";
import { buildHeronPeckVisibilityUpdate } from "./heron-peck.mjs";

export const bindHeronVisibility = (forced, browser) => {
	const bird = readHeroHeron(browser);
	const root = readSceneRoot(browser);
	const updateVisibility = buildHeronPeckVisibilityUpdate({
		forced,
		awake: () => !(isFlying(bird) || isPecking(bird) || isDark(root)),
		schedule: (peck, delay) => schedulePeck(peck, delay, browser),
		play: () => paintPeckMotion(bird),
		stop: () => paintPeckRest(bird),
	});
	bindDrawingEnd(bird, ({ animationName }) => {
		if (animationName !== "peck-tilt") return;
		paintPeckRest(bird);
		// A natural peck that came due during a pressed one is still owed.
		updateVisibility();
	});
	// The day that darkens the scene puts the heron to sleep; a peck owed meanwhile plays when it wakes in view.
	bindSceneAttributeChange({
		root,
		attribute: DARK_ATTRIBUTE,
		onChange: () => updateVisibility(),
		browser,
	});
	bindSceneVisibility({
		targets: [bird],
		onEntries: (entries) => {
			for (const { isIntersecting } of entries)
				updateVisibility(isIntersecting);
		},
		settings: undefined,
		browser,
	});
};
