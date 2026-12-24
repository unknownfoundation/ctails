// A row can open without interrupting an active link or text selection.
import { onEntryPress } from "../adapters/addressed-entry.mjs";
import { isEntryOpen, paintEntryOpen } from "../views/entry-disclosure.mjs";
import { animateFollowingRows, measureFollowingRows } from "./row-motion.mjs";

export function setOpen(row, isOpen, isAnimated) {
	if (isEntryOpen(row) === isOpen) return;
	const motion = measureFollowingRows(row, isAnimated);
	paintEntryOpen(row, isOpen);
	animateFollowingRows(motion);
}

export function bindEntryDisclosure() {
	onEntryPress((row) => setOpen(row, !isEntryOpen(row), true));
}
