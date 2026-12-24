// The field and results have different places on each layout.
export function applySearchPlacement(isNarrow, view) {
	if (isNarrow) view.paintResultsInSearch();
	else view.paintResultsInMain();
}

export function applyMastheadPlacement(isNarrow, view) {
	if (isNarrow) view.paintPhoneMastheadAndSearch();
	else view.paintDesktopMastheadAndSearch();
}
