// Measure the following rows before the disclosure moves them, then animate from their former position.
import {
	finishRowShift,
	startRowShift,
} from "../views/row-disclosure-view.mjs";

export function measureFollowingRows(layout, row, isAnimated) {
	if (!isAnimated) return [];
	return layout.followingRows(row).map((element) => ({
		element,
		top: layout.bounds(element).top,
	}));
}

export function animateFollowingRows(layout, before) {
	for (const { element, top } of before) {
		const shift = top - layout.bounds(element).top;
		if (!shift) continue;
		startRowShift(element, shift);
		layout.bounds(element);
		finishRowShift(element);
	}
}
