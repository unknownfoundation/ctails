// Font loading and a wrapped heading can change either bar after the page opens.
export function createHeaderSizing(layout, view) {
	let stickyTabs;

	function measureTabs() {
		if (stickyTabs)
			view.paintTabsHeight(Math.ceil(layout.bounds(stickyTabs).height));
	}

	function observeHeaderSizes() {
		stickyTabs = layout.readTabs();
		measureTabs();
		if (stickyTabs && layout.canResizeObserve())
			layout.observeSize(measureTabs, stickyTabs);
		if (layout.canResizeObserve())
			layout.observeBars(() => view.paintBarHeights(layout.readBarHeights()));
	}

	return { measureTabs, observeHeaderSizes };
}
