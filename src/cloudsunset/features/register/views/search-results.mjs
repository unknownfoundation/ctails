// Draw matches, the status line and the years temporarily opened by the finder.
export function paintSearchMatches(rows, matches) {
	rows.forEach((row, index) => {
		row.hidden = !matches[index];
	});
}

export const paintNoMatches = (holder, empty) =>
	holder.toggleAttribute("data-nofind", empty);

export function paintSearchYear(target, open) {
	target.open = open;
	if (open) target.dataset.findOpened = "";
	else delete target.dataset.findOpened;
}

export function paintSearchStatus(
	root,
	{ status, empty },
	{ filtering, text, showEmpty },
) {
	root.classList.toggle("is-finding", filtering);
	status.textContent = text;
	empty.hidden = !showEmpty;
}

export const paintQuietFocus = (target, quiet) =>
	target.toggleAttribute("data-quiet-focus", quiet);
export const paintQuietFocusEnd = (target) =>
	target.removeAttribute("data-quiet-focus");
export function paintSearchName(row, name) {
	row.dataset.name = name;
}
