import {
	bindViewportResize,
	readViewportHeight,
} from "../../../shared/adapters/screen.mjs";
import {
	applyMastheadPlacement,
	applySearchPlacement,
} from "./place-search-and-masthead.mjs";

export const paintResponsivePlacement = (isNarrow, placement) => {
	applyMastheadPlacement(isNarrow, placement);
	applySearchPlacement(isNarrow, placement);
};

export const buildResponsiveLayout = (narrowScreenCondition, browser) => {
	return {
		isNarrow: () => narrowScreenCondition.matches,
		onResponsiveChange: (callback) =>
			narrowScreenCondition.addEventListener("change", callback),
		onViewportResize: (callback) => bindViewportResize(callback, browser),
		readViewportHeight: () => readViewportHeight(browser),
	};
};
