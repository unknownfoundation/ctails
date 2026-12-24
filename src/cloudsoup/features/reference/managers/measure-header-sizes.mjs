// Font loading and a wrapped heading can change either bar after the page opens.
export const buildHeaderSizing = (layout, view) => {
	let stickyTabs;

	const measureTabs = () => {
		if (stickyTabs)
			view.paintTabsHeight(Math.ceil(layout.readBounds(stickyTabs).height));
	};

	const bindHeaderSizes = () => {
		stickyTabs = layout.readTabs();
		measureTabs();
		if (stickyTabs) layout.bindSizeObservation(measureTabs, stickyTabs);
		layout.bindBarObservation(() =>
			view.paintBarHeights(layout.readBarHeights()),
		);
	};

	return { measureTabs, bindHeaderSizes };
};
