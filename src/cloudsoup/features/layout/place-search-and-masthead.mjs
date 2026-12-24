// The field and results have different places on each layout.
export const applySearchPlacement = (isNarrow, view) => {
	if (isNarrow) view.writeResultsInSearch();
	else view.writeResultsInMain();
};

export const applyMastheadPlacement = (isNarrow, view) => {
	if (isNarrow) {
		view.writePhoneMasthead();
		view.writePhoneSearch();
	} else {
		view.writeDesktopMasthead();
		view.writeDesktopSearch();
	}
};
