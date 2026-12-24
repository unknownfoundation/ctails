// The phone head and its navigation share a single modal boundary when open.
export const buildLayerState = ({
	page,
	view,
	placeLayout,
	dismissSearchResults,
}) => {
	const { behind, drawer, search, servicesButton, side } = page;
	let isDrawerOpen = false;
	let isSearchOpen = false;
	const hideDrawer = (shouldReturnFocus) => {
		if (!isDrawerOpen) return;
		isDrawerOpen = false;
		view.paintDrawerClosed(page.isNarrow());
		if (shouldReturnFocus) page.focusDrawerOpener();
	};
	const showSearch = () => {
		if (!page.isNarrow()) {
			page.focusField();
			return;
		}
		if (isDrawerOpen) hideDrawer(false);
		isSearchOpen = true;
		view.paintSearchOpen(behind.filter((element) => element !== search));
		page.focusField();
	};
	const hideSearch = (shouldReturnFocus) => {
		if (!isSearchOpen) return;
		isSearchOpen = false;
		view.paintSearchClosed(page.isNarrow() && !isDrawerOpen);
		dismissSearchResults();
		if (shouldReturnFocus) page.focusSearchOpener();
	};
	const applyResponsiveLayout = () => {
		const isNarrow = page.isNarrow();
		if (isNarrow) {
			view.paintSideInert(!isDrawerOpen);
		} else {
			if (isDrawerOpen) hideDrawer(false);
			if (isSearchOpen) hideSearch(false);
			view.paintSideInert(false);
		}
		placeLayout(isNarrow);
	};
	const showDrawer = (isInstant) => {
		if (!page.isNarrow() || isDrawerOpen) return;
		if (isSearchOpen) hideSearch(false);
		isDrawerOpen = true;
		view.paintDrawerOpen({
			isInstant,
			height: page.readTopHeight(),
			inert: behind.filter(
				(element) =>
					element !== drawer && element !== servicesButton && element !== side,
			),
		});
		page.scrollDrawer();
		page.focusDrawerLink(page.readDrawerLink());
		if (isInstant)
			page.nextFrame(() => page.nextFrame(view.paintDrawerTransition));
	};
	view.paintTopBarVisible();
	page.onDrawerPress(() => {
		if (isDrawerOpen) hideDrawer(true);
		else showDrawer(false);
	});
	return {
		hideDrawer,
		hideSearch,
		showDrawer,
		showSearch,
		applyResponsiveLayout,
		isDrawerOpen: () => isDrawerOpen,
		isSearchOpen: () => isSearchOpen,
		isLayerOpen: () => isDrawerOpen || isSearchOpen,
	};
};
