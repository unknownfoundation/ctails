// Move the existing rows so open cards and their controls survive a regroup.
import { SUB_WHEN } from "../consts/register-selectors.mjs";

export function paintSubgroup(sub, rows, empty) {
	sub.list.append(...rows);
	sub.sec.toggleAttribute("data-notime", empty);
}

export const paintVersionsEmpty = (target, empty) =>
	target.toggleAttribute("data-notime", !empty);

export function paintVersionsAhead(target, label, urgency) {
	target.querySelector(SUB_WHEN).textContent = label;
	target.dataset.soon = urgency;
}

export const placePassedRows = (target, rows) => target.append(...rows);

export function paintPassedGroup(target, label, visible, words) {
	target.hidden = !visible;
	if (!visible) target.open = false;
	label.textContent = words;
}
