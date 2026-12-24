// Measure the following rows before the disclosure moves them, then animate from their former position.
import {
	paintRowShiftEnd,
	startRowShift,
} from "../views/row-disclosure-view.mjs";

export function measureFollowingRows(layout, row, isAnimated) {
	if (!isAnimated || layout.isMotionReduced?.()) return [];
	return layout.selectFollowingRows(row).map((element) => ({
		element,
		top: layout.readBounds(element).top,
	}));
}

export function startFollowingRowsMotion(layout, before) {
	for (const { element, top } of before) {
		const shift = top - layout.readBounds(element).top;
		if (!shift) continue;
		startRowShift(element, shift);
		layout.readBounds(element);
		paintRowShiftEnd(element);
	}
}
