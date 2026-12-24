// Opening measurements start from the list's top so the link lands in the same place as fonts and bars settle.
export const buildOpeningAreaControls = (layout, applyTableFits) => {
	let isOpeningPage = true;

	const showCurrentArea = (isOpening) => {
		const list = layout.readAreaList();
		const area = layout.readCurrentArea();
		if (layout.isNarrow()) return;
		if (isOpening) layout.resetAreaScroll(list);
		const listBounds = layout.readBounds(list);
		const areaBounds = layout.readBounds(layout.readAreaLink(area));
		if (
			areaBounds.top < listBounds.top ||
			areaBounds.bottom > listBounds.bottom
		)
			layout.adjustAreaScroll(list, areaBounds.top - listBounds.top);
	};

	const stopOpeningLayout = () => {
		isOpeningPage = false;
	};

	const bindOpeningLayout = () => {
		layout.readFonts().then(() => {
			applyTableFits();
			if (isOpeningPage) showCurrentArea(true);
		});
		layout.bindOpeningGesture(stopOpeningLayout);
		const areas = layout.readAreas();
		layout.bindSizeObservation(() => {
			if (isOpeningPage) showCurrentArea(true);
		}, areas);
	};

	return {
		isOpeningPage: () => isOpeningPage,
		stopOpeningLayout,
		showCurrentArea,
		bindOpeningLayout,
	};
};
