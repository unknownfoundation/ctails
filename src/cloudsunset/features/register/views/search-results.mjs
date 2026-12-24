// Draw matches, the status line and the years temporarily opened by the finder.
import { QUIET_FOCUS_ATTRIBUTE } from "../../../../shared/consts/focus.mjs";

export const paintSearchMatches = (rows, matches) => {
	rows.forEach((row, index) => {
		row.hidden = !matches[index];
	});
};

export const paintNoMatches = (holder, empty) =>
	holder.toggleAttribute("data-not-found", empty);

export const paintSearchYear = (target, open) => {
	target.open = open;
	if (open) target.dataset.findOpened = "";
	else delete target.dataset.findOpened;
};

export const paintSearchYearKept = (target) => {
	delete target.dataset.findOpened;
};

export const paintSearchStatus = (
	root,
	{ status, empty },
	{ filtering, text, showEmpty },
) => {
	root.classList.toggle("is-finding", filtering);
	status.textContent = text;
	empty.hidden = !showEmpty;
};

export const paintQuietFocus = (target, quiet) =>
	target.toggleAttribute(QUIET_FOCUS_ATTRIBUTE, quiet);

export const paintQuietFocusEnd = (target) =>
	target.removeAttribute(QUIET_FOCUS_ATTRIBUTE);

export const paintSearchName = (row, name) => {
	row.dataset.name = name;
};
