// The sun sinks once before a requested Walk begins.
import {
	isAnimated,
	bindDrawingEnd,
	readSceneRoot,
	readSunDisc,
} from "../scene-page-adapter.mjs";
import { paintEntered } from "../views/scene-state.mjs";
import { readReducedMotion } from "../../../../shared/motion/motion.mjs";

export function bindSceneEntrance(onEntered) {
	const disc = readSunDisc();
	bindEntrance(
		{
			animated: !readReducedMotion() && isAnimated(disc),
			onAnimationEnd: (onSceneEntered) =>
				bindDrawingEnd(disc, onSceneEntered, { once: true }),
			enter: () => paintEntered(readSceneRoot()),
		},
		onEntered,
	);
}

export function bindEntrance({ animated, onAnimationEnd, enter }, onEntered) {
	function onSceneEntered() {
		enter();
		onEntered();
	}
	if (animated) onAnimationEnd(onSceneEntered);
	else onSceneEntered();
}
