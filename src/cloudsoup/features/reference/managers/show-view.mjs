// Wait for typefaces before starting the entrance so the head does not jump back to its first frame.
export const showView = ({
	layout,
	view,
	presentation: { applyTableFits, rows, applyCurrentPanel },
	target,
}) => {
	layout.readFonts().then(view.paintInkReady);
	applyTableFits(true);
	if (target) {
		if (layout.isRow(target)) rows.applyRowOpen(target, true, false);
		if (!layout.isReturning) rows.showPageTarget(target);
		layout.focusTargetHeading(target);
	}
	applyCurrentPanel();
};
