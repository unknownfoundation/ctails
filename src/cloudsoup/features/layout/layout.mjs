import {
	bindViewportResize,
	readViewportHeight,
} from "../../../shared/adapters/screen.mjs";
import {
	applyMastheadPlacement,
	applySearchPlacement,
} from "./place-search-and-masthead.mjs";
import { buildPlacementView } from "./placement-view.mjs";
export { buildPlacementView };

export const paintResponsivePlacement = (isNarrow, placement) => {
	applyMastheadPlacement(isNarrow, placement);
	applySearchPlacement(isNarrow, placement);
};

export function buildLayout(narrow, browser) {
	return {
		isNarrow: () => narrow.matches,
		onResponsiveChange: (callback) =>
			narrow.addEventListener("change", callback),
		onViewportResize: (callback) => bindViewportResize(callback, browser),
		readViewportHeight: () => readViewportHeight(browser),
	};
}
