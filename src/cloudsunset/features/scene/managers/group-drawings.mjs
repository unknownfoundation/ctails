// A group's drawing can play again after leaving the window whole.
import {
	canObserveVisibility,
	observeSceneVisibility,
	readGroupDrawings,
} from "../scene-page-adapter.mjs";
import { armDrawing, paintDrawingPlaying } from "../views/scene-state.mjs";

const IN_VIEW_SHARE = 0.6;

export function bindGroupDrawings(browser) {
	if (!canObserveVisibility(browser)) return;
	const drawings = readGroupDrawings(browser);
	for (const drawing of drawings) armDrawing(drawing);
	observeSceneVisibility(
		drawings,
		(entries) => {
			for (const { target, intersectionRatio, isIntersecting } of entries) {
				if (intersectionRatio >= IN_VIEW_SHARE)
					paintDrawingPlaying(target, true);
				else if (!isIntersecting) paintDrawingPlaying(target, false);
			}
		},
		{ threshold: [0, IN_VIEW_SHARE] },
		browser,
	);
}
