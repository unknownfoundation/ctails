import {
	paintRowOpen,
	restartGroupHighlight,
} from "../views/row-disclosure-view.mjs";
import {
	animateFollowingRows,
	measureFollowingRows,
} from "./row-disclosure-motion.mjs";

export function createRowDisclosure(layout) {
	function setRowOpen(row, isOpen, isAnimated) {
		if (layout.isRowOpen(row) === isOpen) return;
		const movement = measureFollowingRows(layout, row, isAnimated);
		paintRowOpen(row, isOpen);
		animateFollowingRows(layout, movement);
	}

	// A group already on screen answers with a highlight so the page stays where the reader left it.
	function revealPageTarget(element, { behavior = "auto" } = {}) {
		const group = behavior === "auto" ? layout.overviewGroup(element) : null;
		const bounds = layout.bounds(group || element);
		const marks = layout.readMarks();
		const top =
			marks && layout.bounds(marks).top <= 0 ? layout.bounds(marks).bottom : 0;
		if (bounds.top >= top && bounds.bottom <= layout.readViewportHeight()) {
			if (group) restartGroupHighlight(group, layout.bounds);
			return;
		}
		layout.scrollTo(element, { block: "start", behavior });
	}

	return { setRowOpen, revealPageTarget };
}
