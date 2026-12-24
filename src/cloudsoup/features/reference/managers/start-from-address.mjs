// Show the controls before measuring the bars and restoring the addressed view.
export function showFromAddress({
	layout,
	view,
	presentation: { showAddressedView, headers, opening, applyCurrentPanel },
	openingActions: {
		isLayerOpen,
		onInitialLayout,
		onResponsiveChange,
		onAddress,
	},
}) {
	view.showControls();
	headers.bindHeaderSizes();
	opening.bindOpeningLayout();
	layout.onResponsiveChange(onResponsiveChange);
	const target = layout.resolveViewFragment(layout.readHash());
	showAddressedView(target);
	layout.onLoad(() => {
		if (opening.isOpeningPage()) opening.showCurrentArea(true);
		headers.measureTabs();
		if (
			target &&
			opening.isOpeningPage() &&
			!layout.isReturning &&
			!isLayerOpen()
		)
			layout.scrollTo(target, { block: "start" });
		applyCurrentPanel();
	});
	onInitialLayout();
	opening.showCurrentArea(true);
	onAddress();
}
