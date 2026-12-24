// The sun sinks once before a requested Walk begins.
import {
	isAnimated,
	bindDrawingEnd,
	readSceneRoot,
	readSunDisc,
} from "../scene-page-adapter.mjs";
import { paintEntered } from "../views/scene-state.mjs";

export function bindSceneEntrance(onEntered) {
	const disc = readSunDisc();
	bindEntrance(
		{
			animated: isAnimated(disc),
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
