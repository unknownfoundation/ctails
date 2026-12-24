import { ROW_BUTTON, ROW_OPEN } from "../consts/reference-selectors.mjs";

export function paintRowOpen(row, isOpen) {
	row.classList.toggle(ROW_OPEN, isOpen);
	row
		.querySelector(ROW_BUTTON)
		.setAttribute("aria-expanded", isOpen ? "true" : "false");
}

export function paintGroupHighlight(group, measureBounds) {
	group.classList.remove("is-found");
	measureBounds(group);
	group.classList.add("is-found");
	group.addEventListener("animationend", function onAnimationEnd() {
		group.classList.remove("is-found");
		group.removeEventListener("animationend", onAnimationEnd);
	});
}

export function startRowShift(row, shift) {
	row.classList.remove("row-shifting");
	row.classList.add("row-shift-start");
	row.style.setProperty("--row-shift", `${shift}px`);
}

export function paintRowShiftEnd(row) {
	row.classList.add("row-shifting");
	row.classList.remove("row-shift-start");
	row.style.removeProperty("--row-shift");
	row.addEventListener("transitionend", function onAnimationEnd() {
		row.classList.remove("row-shifting");
		row.removeEventListener("transitionend", onAnimationEnd);
	});
}
