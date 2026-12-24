// The sun sinks once before a requested Walk begins.

import { readReducedMotion } from "../../../../shared/adapters/screen.mjs";
import {
	bindDrawingEnd,
	isAnimated,
	readSceneRoot,
	readSunDisc,
} from "../scene-page-adapter.mjs";
import { paintEntered } from "../views/scene-state.mjs";

const bindEntrance = ({ animated, onAnimationEnd, enter }, onEntered) => {
	const onSceneEntered = () => {
		enter();
		onEntered();
	};
	if (animated) onAnimationEnd(onSceneEntered);
	else onSceneEntered();
};

export const bindSceneEntrance = (onEntered) => {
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
};
