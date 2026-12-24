// Measure only the following rows, then replay their displacement after the disclosure changes the layout.

import {
	readReducedMotion,
	readViewportHeight,
} from "../../../../shared/adapters/screen.mjs";
import { scheduleFrame } from "../../../adapters/animation-frame.mjs";
import { readRegisterBrowser } from "../adapters/register-page.mjs";
import {
	readFollowingRows,
	readRowLayoutWidth,
	readRowTop,
} from "../adapters/row-controls.mjs";
import {
	paintRowDisplacement,
	paintRowDisplacementEnd,
} from "../views/following-rows.mjs";

export const measureFollowingRows = (row, isAnimated) => {
	const followingRows =
		isAnimated && !readReducedMotion(readRegisterBrowser())
			? readFollowingRows(row)
			: [];
	return { followingRows, before: followingRows.map(readRowTop) };
};

export const startFollowingRowsMotion = ({ followingRows, before }) => {
	if (!followingRows.length) return;
	const viewportHeight = readViewportHeight(readRegisterBrowser());
	const displacements = followingRows.map((row, index) => {
		const after = readRowTop(row);
		return { row, after, previous: before[index] };
	});
	// A closing disclosure can bring an offscreen row into the viewport.
	const visible = displacements.filter(
		({ after, previous }) => Math.min(after, previous) < viewportHeight,
	);
	if (!visible.length) return;
	for (const { row, after, previous } of visible)
		paintRowDisplacement(row, previous - after);
	readRowLayoutWidth();
	scheduleFrame(() => {
		for (const { row } of visible) paintRowDisplacementEnd(row);
	}, readRegisterBrowser());
};
