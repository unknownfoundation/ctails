// An addressed peck plays on sight. The natural peck is timed from opening.
import {
	hasVisibilityObserver,
	bindSceneVisibility,
	bindDrawingEnd,
	readHeroHeron,
	readSceneRoot,
	schedulePeck,
} from "../scene-page-adapter.mjs";
import {
	isDark,
	isFlying,
	isPecking,
	paintPeckMotion,
	paintPeckRest,
} from "../views/scene-state.mjs";
import { bindHeronPeck } from "./heron-peck.mjs";

export function bindHeronVisibility(forced, browser) {
	const bird = readHeroHeron(browser);
	const root = readSceneRoot(browser);
	bindDrawingEnd(bird, ({ animationName }) => {
		if (animationName === "peck-tilt") paintPeckRest(bird);
	});
	const updateVisibility = bindHeronPeck({
		forced,
		awake: () => !isFlying(bird) && !isPecking(bird) && !isDark(root),
		schedule: (peck, delay) => schedulePeck(peck, delay, browser),
		play: () => paintPeckMotion(bird),
		stop: () => paintPeckRest(bird),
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
