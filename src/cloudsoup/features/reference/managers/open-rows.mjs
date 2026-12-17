// ---------- a row that opens to a card: the rows under it slide by the card's height ----------
import {
	$,
	ROW_BUTTON,
	GROUP_SQUARE,
	MARKS,
	view,
} from "../../../adapters/reference-page.mjs";
import {
	measureFollowingRows,
	animateFollowingRows,
} from "./row-disclosure-motion.mjs";

export function setRowOpen(row, isOpen, isAnimated) {
	const rowButton = $(ROW_BUTTON, row);
	if (row.classList.contains("is-open") === isOpen) return;
	const movement = measureFollowingRows(row, isAnimated);
	row.classList.toggle("is-open", isOpen);
	rowButton.setAttribute("aria-expanded", isOpen ? "true" : "false");
	animateFollowingRows(movement);
}

export const isRow = (element) => element?.classList?.contains("row");

// a press on a thing of the page brings it to the window's top only when it is not wholly in sight already: a group
// of the overview that stands on the screen stays where it is, and the page does not slide under the reader
export function revealPageTarget(element, { behavior = "auto" } = {}) {
	const group = behavior === "auto" ? element.closest(GROUP_SQUARE) : null;
	const bounds = (group || element).getBoundingClientRect();
	const marks = $(MARKS, view);
	const top =
		marks && marks.getBoundingClientRect().top <= 0
			? marks.getBoundingClientRect().bottom
			: 0;
	if (bounds.top >= top && bounds.bottom <= window.innerHeight) {
		// nothing moved: a group's plate answers once, so the eye finds it (.is-found)
		if (group) {
			group.classList.remove("is-found");
			group.getBoundingClientRect();
			group.classList.add("is-found");
			group.addEventListener("animationend", function off() {
				group.classList.remove("is-found");
				group.removeEventListener("animationend", off);
			});
		}
		return;
	}
	element.scrollIntoView({ block: "start", behavior });
}
