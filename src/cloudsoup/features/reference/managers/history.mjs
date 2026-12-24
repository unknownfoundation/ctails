// Back can restore before the card's fonts and table columns reach their final positions.
function isPlainClick(event) {
	return (
		!event.defaultPrevented &&
		event.button === 0 &&
		!event.metaKey &&
		!event.ctrlKey &&
		!event.shiftKey &&
		!event.altKey
	);
}

function findLinkTarget(layout, { link, href, isLocal, isFromSide }) {
	if (isLocal) return layout.resolveViewFragment(href);
	if (isFromSide && layout.isCurrentPageLink(link)) return layout.readHeading();
	return null;
}

export function bindHistory(
	layout,
	{ rows, updateCurrentPanel, finishOpeningLayout },
	onLocalTarget,
) {
	if (layout.isCard()) layout.bindReadingPosition();

	// Follow local links without competing with the browser's own document navigation.
	layout.onClick((event) => {
		const link = layout.readLink(event.target);
		if (!link || !isPlainClick(event)) return;
		if (layout.isSkipLink(link)) return;

		const href = layout.readHref(link);
		const isLocal = href.startsWith("#");
		const isFromSide = layout.isInSide(link);
		const target = findLinkTarget(layout, { link, href, isLocal, isFromSide });
		if (!target) return;

		onLocalTarget(() => layout.isFromResults(link));
		if (layout.isRow(target)) rows.setRowOpen(target, true, true);
		if (isFromSide) {
			// The native fragment jump would compete with bringing the heading into view.
			event.preventDefault();
			finishOpeningLayout();
			layout.pushFragment(isLocal ? href : "");
			rows.revealPageTarget(target, { behavior: "smooth" });
			layout.focusTargetHeading(target);
			updateCurrentPanel();
			return;
		}
		if (layout.readHash() === href) {
			rows.revealPageTarget(target);
			layout.focusTargetHeading(target);
			updateCurrentPanel();
		}
	});
	layout.onHashChange(() => {
		const target = layout.resolveViewFragment(layout.readHash());
		if (!target) return;
		if (layout.isRow(target)) rows.setRowOpen(target, true, false);
		rows.revealPageTarget(target);
		layout.focusTargetHeading(target);
		updateCurrentPanel();
	});
}
