// Show the controls before measuring the bars and restoring the addressed view.
export function openFromAddress(
	layout,
	view,
	{ showAddressedView, headers, opening, updateCurrentPanel },
	{ isLayerOpen, onInitialLayout, onResponsiveChange, onAddress },
) {
	view.showControls();
	headers.observeHeaderSizes();
	opening.trackOpeningLayout();
	layout.onResponsiveChange(onResponsiveChange);
	const target = layout.resolveViewFragment(layout.readHash());
	showAddressedView(target);
	layout.onLoad(() => {
		if (opening.isOpeningPage()) opening.revealArea(true);
		headers.measureTabs();
		if (
			target &&
			opening.isOpeningPage() &&
			!layout.isReturning &&
			!isLayerOpen()
		)
			layout.scrollTo(target, { block: "start" });
		updateCurrentPanel();
	});
	onInitialLayout();
	opening.revealArea(true);
	onAddress();
}
