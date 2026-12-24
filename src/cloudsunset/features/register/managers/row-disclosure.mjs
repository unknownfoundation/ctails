// A row can open without interrupting an active link or text selection.
import { bindEntryPress } from "../adapters/addressed-entry.mjs";
import { isEntryOpen, paintEntryOpen } from "../views/entry-disclosure.mjs";
import {
	startFollowingRowsMotion,
	measureFollowingRows,
} from "./row-motion.mjs";

export function applyEntryOpen(row, isOpen, isAnimated) {
	if (isEntryOpen(row) === isOpen) return;
	const motion = measureFollowingRows(row, isAnimated);
	paintEntryOpen(row, isOpen);
	startFollowingRowsMotion(motion);
}

export function bindEntryDisclosure() {
	bindEntryPress((row) => applyEntryOpen(row, !isEntryOpen(row), true));
}
