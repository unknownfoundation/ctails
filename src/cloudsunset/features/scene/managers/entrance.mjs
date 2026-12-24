// The sun sinks once before a requested Walk begins.
import {
	isAnimated,
	onDrawingEnd,
	readSceneRoot,
	readSunDisc,
} from "../scene-page-adapter.mjs";
import { paintEntered } from "../views/scene-state.mjs";

export function bindSceneEntrance(onEntered) {
	const disc = readSunDisc();
	bindEntrance(
		{
			animated: isAnimated(disc),
			onAnimationEnd: (entered) => onDrawingEnd(disc, entered, { once: true }),
			enter: () => paintEntered(readSceneRoot()),
		},
		onEntered,
	);
}

export function bindEntrance({ animated, onAnimationEnd, enter }, onEntered) {
	function entered() {
		enter();
		onEntered();
	}
	if (animated) onAnimationEnd(entered);
	else entered();
}
