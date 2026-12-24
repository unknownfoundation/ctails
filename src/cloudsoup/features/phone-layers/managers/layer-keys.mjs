// Change only the Tab transitions that cross the result group.
function handleSearchResultTab(event, page, isSearchOpen) {
	if (event.key !== "Tab" || !page.readQuery().trim()) return false;
	const links = page.readResultLinks();
	if (!links.length) return false;
	const stops = page.readTabStops(isSearchOpen);
	if (isSearchOpen) stops.push(...page.readNoticeStops());
	const ordered = stops.filter((element) => !page.isResult(element));
	ordered.splice(ordered.indexOf(page.find) + 1, 0, ...links);
	const current = page.readFocus();
	const focusIndex = ordered.indexOf(current);
	if (focusIndex < 0) return false;
	const direction = event.shiftKey ? -1 : 1;
	let next = focusIndex + direction;
	if (isSearchOpen) next = (next + ordered.length) % ordered.length;
	const target = ordered[next];
	if (!target || target === stops[stops.indexOf(current) + direction])
		return false;
	event.preventDefault();
	page.focus(target);
	return true;
}

export function trapLayerFocus(event, page, layer) {
	if (event.key !== "Tab") return;
	const stops = page.readLayerStops(layer);
	stops.push(...page.readNoticeStops());
	const first = stops[0],
		last = stops.at(-1);
	if (!first) return;
	const current = page.readFocus();
	if (
		!stops.includes(current) ||
		(event.shiftKey && current === first) ||
		(!event.shiftKey && current === last)
	) {
		event.preventDefault();
		page.focus(event.shiftKey ? last : first);
	}
}

export function bindLayerKeys(
	page,
	layers,
	keyboard,
	{ clearSearch, isAboutOpen },
) {
	keyboard.registerCloser(() => {
		if (layers.isDrawerOpen()) {
			layers.closeDrawer(true);
			return true;
		}
		if (layers.isSearchOpen()) {
			layers.closeSearch(true);
			return true;
		}
		if (page.readFocus() === page.find && page.readQuery()) {
			clearSearch();
			return true;
		}
		return false;
	});
	keyboard.observeFocus((event) => {
		if (isAboutOpen()) return;
		if (layers.isDrawerOpen()) {
			trapLayerFocus(event, page, page.drawer);
			return;
		}
		const isSearchOpen = layers.isSearchOpen();
		if (!handleSearchResultTab(event, page, isSearchOpen) && isSearchOpen)
			trapLayerFocus(event, page, page.search);
	});
}
