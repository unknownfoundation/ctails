// Each upper bound is exclusive.

export const findScreenClass = (
	width,
	classes,
	isBelow = (screen) => width < screen.below,
) => {
	let match = classes.desktop;
	for (const screen of Object.values(classes)) {
		if (screen.below < (match.below ?? Infinity) && isBelow(screen))
			match = screen;
	}
	return match.name;
};

export const findPhoneDialogClass = (width, { narrowBelow, name }) => {
	if (width < narrowBelow) return name;
	return null;
};
