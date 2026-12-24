// An addressed peck plays on sight. The natural peck is timed from opening.
import {
	canObserveVisibility,
	observeSceneVisibility,
	onDrawingEnd,
	readHeroHeron,
	readSceneRoot,
	schedulePeck,
} from "../scene-page-adapter.mjs";
import {
	isDark,
	isFlying,
	isPecking,
	playPeck,
	stopPeck,
} from "../views/scene-state.mjs";
import { observeHeronPeck } from "./heron-peck.mjs";

export function bindHeronVisibility(forced, browser) {
	const bird = readHeroHeron(browser);
	const root = readSceneRoot(browser);
	onDrawingEnd(bird, ({ animationName }) => {
		if (animationName === "peck-tilt") stopPeck(bird);
	});
	const updateVisibility = observeHeronPeck({
		forced,
		awake: () => !isFlying(bird) && !isPecking(bird) && !isDark(root),
		schedule: (peck, delay) => schedulePeck(peck, delay, browser),
		play: () => playPeck(bird),
		stop: () => stopPeck(bird),
	});
	if (canObserveVisibility(browser)) {
		observeSceneVisibility(
			[bird],
			(entries) => {
				for (const { isIntersecting } of entries)
					updateVisibility(isIntersecting);
			},
			undefined,
			browser,
		);
	} else updateVisibility(true);
}
