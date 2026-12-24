// Measure only the following rows, then replay their displacement after the disclosure changes the layout.
import { FLIP_ROW_COUNT } from "../config/register-layout.mjs";
import { scheduleFrame } from "../../../adapters/animation-frame.mjs";
import { measureRowLayout } from "../adapters/register-controls.mjs";
import { readRegisterBrowser } from "../adapters/register-page.mjs";
import { readReducedMotion } from "../../../../shared/motion/motion.mjs";
import {
	paintRowDisplacementEnd,
	paintRowDisplacement,
	readFollowingRows,
	readRowTop,
} from "../views/following-rows.mjs";

export function measureFollowingRows(row, isAnimated) {
	const followingRows =
		isAnimated && !readReducedMotion(readRegisterBrowser())
			? readFollowingRows(row, FLIP_ROW_COUNT)
			: [];
	return { followingRows, before: followingRows.map(readRowTop) };
}

export function startFollowingRowsMotion({ followingRows, before }) {
	if (!followingRows.length) return;
	for (const [index, row] of followingRows.entries())
		paintRowDisplacement(row, before[index] - readRowTop(row));
	measureRowLayout();
	scheduleFrame(() => {
		for (const row of followingRows) paintRowDisplacementEnd(row);
	}, readRegisterBrowser());
}
