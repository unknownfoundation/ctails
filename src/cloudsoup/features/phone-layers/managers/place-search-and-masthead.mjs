// The field and results have different places on each layout.
export function placeSearchResults(isNarrow, view) {
	if (isNarrow) view.placeResultsInSearch();
	else view.placeResultsInMain();
}

export function placeMasthead(isNarrow, view) {
	if (isNarrow) view.placePhoneMastheadAndSearch();
	else view.placeDesktopMastheadAndSearch();
}
