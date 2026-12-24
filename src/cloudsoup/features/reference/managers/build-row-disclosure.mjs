import {
	paintRowOpen,
	paintGroupHighlight,
} from "../views/row-disclosure-view.mjs";
import {
	startFollowingRowsMotion,
	measureFollowingRows,
} from "./row-disclosure-motion.mjs";

export const buildRowDisclosure = (layout) => {
	const applyRowOpen = (row, isOpen, isAnimated) => {
		if (layout.isRowOpen(row) === isOpen) return;
		const movement = measureFollowingRows(layout, row, isAnimated);
		paintRowOpen(row, isOpen);
		startFollowingRowsMotion(layout, movement);
	};

	// A group already on screen answers with a highlight so the page stays where the reader left it.
	const showPageTarget = (element, { behavior = "auto" } = {}) => {
		const group = behavior === "auto" ? layout.overviewGroup(element) : null;
		const bounds = layout.readBounds(group || element);
		const marks = layout.readMarks();
		const top =
			marks && layout.readBounds(marks).top <= 0
				? layout.readBounds(marks).bottom
				: 0;
		if (bounds.top >= top && bounds.bottom <= layout.readViewportHeight()) {
			if (group) {
				paintGroupHighlight(group, false);
				layout.readBounds(group);
				paintGroupHighlight(group, true);
				layout.bindGroupAnimationEnd(group, () =>
					paintGroupHighlight(group, false),
				);
			}
			return;
		}
		layout.scrollTo(element, { block: "start", behavior });
	};

	return { applyRowOpen, showPageTarget };
};
