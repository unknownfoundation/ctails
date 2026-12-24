// The phone head and its navigation share a single modal boundary when open.
export function buildLayerState({
	page,
	view,
	placeLayout,
	dismissSearchResults,
}) {
	const { behind, drawer, search, servicesButton, side } = page;
	let drawerOpen = false;
	let searchOpen = false;

	function applyResponsiveLayout() {
		const isNarrow = page.isNarrow();
		if (isNarrow) {
			view.paintSideInert(!drawerOpen);
		} else {
			if (drawerOpen) hideDrawer(false);
			if (searchOpen) hideSearch(false);
			view.paintSideInert(false);
		}
		placeLayout(isNarrow);
	}

	function showDrawer(isInstant) {
		if (!page.isNarrow() || drawerOpen) return;
		if (searchOpen) hideSearch(false);
		drawerOpen = true;
		view.paintDrawerOpen({
			isInstant,
			height: page.readTopHeight(),
			inert: behind.filter(
				(element) =>
					element !== drawer && element !== servicesButton && element !== side,
			),
		});
		page.scrollDrawer();
		const here = page.readDrawerLink();
		if (here) page.focusDrawerLink(here);
		else page.focusDrawerOpener();
		if (isInstant)
			page.nextFrame(() => page.nextFrame(view.paintDrawerTransition));
	}

	function hideDrawer(shouldReturnFocus) {
		if (!drawerOpen) return;
		drawerOpen = false;
		view.paintDrawerClosed(page.isNarrow());
		if (shouldReturnFocus) page.focusDrawerOpener();
	}

	function showSearch() {
		if (!page.isNarrow()) {
			page.focusField();
			return;
		}
		if (drawerOpen) hideDrawer(false);
		searchOpen = true;
		view.paintSearchOpen(behind.filter((element) => element !== search));
		page.focusField();
	}

	function hideSearch(shouldReturnFocus) {
		if (!searchOpen) return;
		searchOpen = false;
		view.paintSearchClosed(page.isNarrow() && !drawerOpen);
		dismissSearchResults();
		if (shouldReturnFocus) page.focusSearchOpener();
	}

	view.showTopBar();
	page.onDrawerPress(() => {
		if (drawerOpen) hideDrawer(true);
		else showDrawer(false);
	});

	return {
		hideDrawer,
		hideSearch,
		showDrawer,
		showSearch,
		applyResponsiveLayout,
		isDrawerOpen: () => drawerOpen,
		isSearchOpen: () => searchOpen,
		isLayerOpen: () => drawerOpen || searchOpen,
	};
}
