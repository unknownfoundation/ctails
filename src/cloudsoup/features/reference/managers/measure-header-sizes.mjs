// Font loading and a wrapped heading can change either bar after the page opens.
export function buildHeaderSizing(layout, view) {
	let stickyTabs;

	function measureTabs() {
		if (stickyTabs)
			view.paintTabsHeight(Math.ceil(layout.readBounds(stickyTabs).height));
	}

	function bindHeaderSizes() {
		stickyTabs = layout.readTabs();
		measureTabs();
		if (stickyTabs && layout.canResizeObserve())
			layout.bindSizeObservation(measureTabs, stickyTabs);
		if (layout.canResizeObserve())
			layout.bindBarObservation(() =>
				view.paintBarHeights(layout.readBarHeights()),
			);
	}

	return { measureTabs, bindHeaderSizes };
}
