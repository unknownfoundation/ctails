// Show the controls before measuring the bars and restoring the addressed view.
export const showFromAddress = ({
	layout,
	view,
	presentation: { showAddressedView, headers, opening, applyCurrentPanel },
	openingActions: {
		isLayerOpen,
		onInitialLayout,
		onResponsiveChange,
		onAddress,
	},
}) => {
	view.paintControlsVisible();
	headers.bindHeaderSizes();
	opening.bindOpeningLayout();
	layout.onResponsiveChange(onResponsiveChange);
	const target = layout.readViewFragment(layout.readHash());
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
};
