// Wait for typefaces before starting the entrance so the head does not jump back to its first frame.
export function showView(
	layout,
	view,
	{ fitTables, rows, updateCurrentPanel },
	target,
) {
	const fonts = layout.readFonts();
	if (fonts) fonts.then(view.inkView, view.inkView);
	else view.inkView();
	fitTables(true);
	if (target) {
		if (layout.isRow(target)) rows.setRowOpen(target, true, false);
		if (!layout.isReturning) rows.revealPageTarget(target);
		layout.focusTargetHeading(target);
	}
	updateCurrentPanel();
}
