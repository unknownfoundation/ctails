// An addressed peck plays on sight. The natural peck is timed from opening.
import {
	hasVisibilityObserver,
	bindSceneVisibility,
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
import { bindHeronPeck } from "./heron-peck.mjs";

export function bindHeronVisibility(forced, browser) {
	const bird = readHeroHeron(browser);
	const root = readSceneRoot(browser);
	onDrawingEnd(bird, ({ animationName }) => {
		if (animationName === "peck-tilt") stopPeck(bird);
	});
	const updateVisibility = bindHeronPeck({
		forced,
		awake: () => !isFlying(bird) && !isPecking(bird) && !isDark(root),
		schedule: (peck, delay) => schedulePeck(peck, delay, browser),
		play: () => playPeck(bird),
		stop: () => stopPeck(bird),
	});
	if (hasVisibilityObserver(browser)) {
		bindSceneVisibility(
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
