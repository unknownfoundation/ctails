// Opening measurements start from the list's top so the link lands in the same place as fonts and bars settle.
export function createOpeningLayout(layout, fitTables) {
	let isOpeningPage = true;

	function revealArea(isOpening) {
		const list = layout.readAreaList();
		const area = layout.readCurrentArea();
		if (!list || !area || layout.isNarrow()) return;
		if (isOpening) layout.resetAreaScroll(list);
		const listBounds = layout.bounds(list);
		const areaBounds = layout.bounds(layout.readAreaLink(area));
		if (
			areaBounds.top < listBounds.top ||
			areaBounds.bottom > listBounds.bottom
		)
			layout.adjustAreaScroll(list, areaBounds.top - listBounds.top);
	}

	function finishOpeningLayout() {
		isOpeningPage = false;
	}

	function trackOpeningLayout() {
		layout.readFonts()?.then(() => {
			fitTables();
			if (isOpeningPage) revealArea(true);
		});
		layout.onOpeningGesture(finishOpeningLayout);
		const areas = layout.readAreas();
		if (layout.canResizeObserve() && areas)
			layout.observeSize(() => {
				if (isOpeningPage) revealArea(true);
			}, areas);
	}

	return {
		isOpeningPage: () => isOpeningPage,
		finishOpeningLayout,
		revealArea,
		trackOpeningLayout,
	};
}
