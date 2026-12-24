// Measure the following rows before the disclosure moves them, then animate from their former position.
import {
	paintRowShiftEnd,
	paintRowShiftFinished,
	paintRowShiftStart,
} from "../views/row-disclosure-view.mjs";

export const measureFollowingRows = (layout, row, isAnimated) => {
	if (!isAnimated || layout.isMotionReduced()) return [];
	return layout.listFollowingRows(row).map((element) => ({
		element,
		top: layout.readBounds(element).top,
	}));
};

export const startFollowingRowsMotion = (layout, before) => {
	for (const { element, top } of before) {
		const shift = top - layout.readBounds(element).top;
		if (!shift) continue;
		paintRowShiftStart(element, shift);
		layout.readBounds(element);
		paintRowShiftEnd(element);
		layout.bindRowTransitionEnd(element, () => paintRowShiftFinished(element));
	}
};
