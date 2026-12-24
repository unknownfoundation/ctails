// The entry knob and row class show the same open state.
import { ROW_KNOB } from "../consts/register-selectors.mjs";

export const isEntryOpen = (row) => row.classList.contains("is-open");

export const paintEntryOpen = (row, open) => {
	row.classList.toggle("is-open", open);
	row.querySelector(ROW_KNOB).setAttribute("aria-expanded", String(open));
};
