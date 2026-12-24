// Move the existing rows so open cards and their controls survive a regroup.
import {
	SUBGROUP_WHEN,
	NO_TIME_ATTRIBUTE,
} from "../consts/register-selectors.mjs";

export function paintSubgroup(subgroup, rows, empty) {
	subgroup.list.append(...rows);
	subgroup.section.toggleAttribute(NO_TIME_ATTRIBUTE, empty);
}

export const paintVersionsEmpty = (target, empty) =>
	target.toggleAttribute(NO_TIME_ATTRIBUTE, !empty);

export function paintVersionsAhead(target, label, urgency) {
	target.querySelector(SUBGROUP_WHEN).textContent = label;
	target.dataset.soon = urgency;
}

export const paintPassedRows = (target, rows) => target.append(...rows);

export function paintPassedGroup({ target, label, visible, words }) {
	target.hidden = !visible;
	if (!visible) target.open = false;
	label.textContent = words;
}
