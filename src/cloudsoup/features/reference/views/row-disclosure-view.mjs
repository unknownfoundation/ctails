import { ROW_BUTTON, ROW_OPEN } from "../consts/reference-selectors.mjs";

export const paintRowOpen = (row, isOpen) => {
	row.classList.toggle(ROW_OPEN, isOpen);
	row
		.querySelector(ROW_BUTTON)
		.setAttribute("aria-expanded", isOpen ? "true" : "false");
};

export const paintGroupHighlight = (group, isHighlighted) => {
	if (isHighlighted) group.classList.add("is-found");
	else group.classList.remove("is-found");
};

export const paintRowShiftStart = (row, shift) => {
	row.classList.remove("row-shifting");
	row.classList.add("row-shift-start");
	row.style.setProperty("--row-shift", `${shift}px`);
};

export const paintRowShiftEnd = (row) => {
	row.classList.add("row-shifting");
	row.classList.remove("row-shift-start");
	row.style.removeProperty("--row-shift");
};

export const paintRowShiftFinished = (row) => {
	row.classList.remove("row-shifting");
};
