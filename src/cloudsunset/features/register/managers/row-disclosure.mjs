// A row can open without interrupting an active link or text selection.
import { bindEntryPress } from "../adapters/row-controls.mjs";
import { isEntryOpen, paintEntryOpen } from "../views/entry-disclosure.mjs";
import {
	measureFollowingRows,
	startFollowingRowsMotion,
} from "./row-motion.mjs";

export const applyEntryOpen = (row, isOpen, isAnimated) => {
	if (isEntryOpen(row) === isOpen) return;
	const motion = measureFollowingRows(row, isAnimated);
	paintEntryOpen(row, isOpen);
	startFollowingRowsMotion(motion);
};

export const bindEntryDisclosure = () => {
	bindEntryPress(({ row, isKnob, isNativeControl, readSelection }) => {
		if (!isKnob && (isNativeControl || readSelection())) return;
		applyEntryOpen(row, !isEntryOpen(row), true);
	});
};
