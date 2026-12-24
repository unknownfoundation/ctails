export function buildPlacementView(search, masthead) {
	return {
		paintResultsInSearch: search.paintResultsInSearch,
		paintResultsInMain: search.paintResultsInMain,
		paintPhoneMastheadAndSearch() {
			masthead.paintPhoneMasthead();
			search.paintPhoneSearch();
		},
		paintDesktopMastheadAndSearch() {
			masthead.paintDesktopMasthead();
			search.paintDesktopSearch();
		},
	};
}
