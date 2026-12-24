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

function findLinkTarget(
	layout,
	{ link, href: linkAddress, isLocal, isFromSide },
) {
	if (isLocal) return layout.resolveViewFragment(linkAddress);
	if (isFromSide && layout.isCurrentPageLink(link)) return layout.readHeading();
	return null;
}

export function bindHistory({
	layout,
	presentation: { rows, applyCurrentPanel, stopOpeningLayout },
	onLocalTarget,
	onAddressChange,
}) {
	if (layout.isCard()) layout.bindReadingPosition();

	// Follow local links without competing with the browser's own document navigation.
	layout.onClick((event) => {
		const link = layout.readLink(event.target);
		if (!(link && isPlainClick(event))) return;
		if (layout.isSkipLink(link)) return;

		const linkAddress = layout.readHref(link);
		const isLocal = linkAddress.startsWith("#");
		const isFromSide = layout.isInSide(link);
		const target = findLinkTarget(layout, {
			link,
			href: linkAddress,
			isLocal,
			isFromSide,
		});
		if (!target) return;

		onLocalTarget(() => layout.isFromResults(link));
		if (layout.isRow(target)) rows.applyRowOpen(target, true, true);
		if (isFromSide) {
			// The native fragment jump would compete with bringing the heading into view.
			event.preventDefault();
			stopOpeningLayout();
			layout.pushFragment(isLocal ? linkAddress : "");
			rows.showPageTarget(target, { behavior: "smooth" });
			layout.focusTargetHeading(target);
			applyCurrentPanel();
			return;
		}
		if (layout.readHash() === linkAddress) {
			rows.showPageTarget(target);
			layout.focusTargetHeading(target);
			applyCurrentPanel();
		}
	});
	layout.onHashChange(() => {
		// A window left open would cover the place the address names.
		onAddressChange();
		const target = layout.resolveViewFragment(layout.readHash());
		if (!target) return;
		if (layout.isRow(target)) rows.applyRowOpen(target, true, false);
		rows.showPageTarget(target);
		layout.focusTargetHeading(target);
		applyCurrentPanel();
	});
}
