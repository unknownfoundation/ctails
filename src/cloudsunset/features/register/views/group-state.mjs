// Move the existing rows so open cards and their controls survive a regroup.
import {
	ENTRY_GROUP_WHEN,
	NO_TIME_ATTRIBUTE,
} from "../consts/register-selectors.mjs";

export const paintEntryGroup = (entryGroup, rows, empty) => {
	entryGroup.list.append(...rows);
	entryGroup.section.toggleAttribute(NO_TIME_ATTRIBUTE, empty);
};

export const paintVersionsEmpty = (target, empty) =>
	target.toggleAttribute(NO_TIME_ATTRIBUTE, !empty);

export const paintVersionsAhead = (target, label, urgency) => {
	target.querySelector(ENTRY_GROUP_WHEN).textContent = label;
	target.dataset.soon = urgency;
};

export const paintPassedRows = (target, rows) => target.append(...rows);

export const paintPassedGroup = ({ target, label, visible, words, isOpen }) => {
	target.hidden = !visible;
	if (isOpen !== undefined) target.open = isOpen;
	label.textContent = words;
};
