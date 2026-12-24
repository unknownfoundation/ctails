// Each upper bound is exclusive.

export function findScreenClass(width, classes) {
	let match = classes.desktop;
	for (const screen of Object.values(classes)) {
		if (width < screen.below && screen.below < (match.below ?? Infinity))
			match = screen;
	}
	return match.name;
}

export function findPhoneDialogClass(width, { narrowBelow }) {
	if (width < narrowBelow) return "narrow";
	return null;
}
