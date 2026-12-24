// A group's drawing can play again after leaving the window whole.
import { IN_VIEW_SHARE } from "../config/scene-motion.mjs";
import { bindSceneVisibility } from "../scene-page-adapter.mjs";
import {
	paintDrawingArmed,
	paintDrawingPlaying,
} from "../views/scene-state.mjs";

export const bindGroupDrawings = (readGroupDrawings, browser) => {
	const drawings = readGroupDrawings(browser);
	for (const drawing of drawings) paintDrawingArmed(drawing);
	bindSceneVisibility({
		targets: drawings,
		onEntries: (entries) => {
			for (const { target, intersectionRatio, isIntersecting } of entries) {
				if (intersectionRatio >= IN_VIEW_SHARE)
					paintDrawingPlaying(target, true);
				else if (!isIntersecting) paintDrawingPlaying(target, false);
			}
		},
		settings: { threshold: [0, IN_VIEW_SHARE] },
		browser,
	});
};
