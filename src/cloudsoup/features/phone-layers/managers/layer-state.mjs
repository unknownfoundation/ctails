// The phone head and its navigation share a single modal boundary when open.
import {
	placeMasthead,
	placeSearchResults,
} from "./place-search-and-masthead.mjs";

export function createLayerState(page, view, placement, dismissSearchResults) {
	const { behind, drawer, search, servicesButton, side } = page;
	let drawerOpen = false;
	let searchOpen = false;

	function updateResponsiveLayout() {
		const isNarrow = page.isNarrow();
		if (isNarrow) {
			view.setSideInert(!drawerOpen);
		} else {
			if (drawerOpen) closeDrawer(false);
			if (searchOpen) closeSearch(false);
			view.setSideInert(false);
		}
		placeMasthead(isNarrow, placement);
		placeSearchResults(isNarrow, placement);
	}

	function openDrawer(isInstant) {
		if (!page.isNarrow() || drawerOpen) return;
		if (searchOpen) closeSearch(false);
		drawerOpen = true;
		view.openDrawer({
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
			page.nextFrame(() => page.nextFrame(view.finishInstantDrawer));
	}

	function closeDrawer(shouldReturnFocus) {
		if (!drawerOpen) return;
		drawerOpen = false;
		view.closeDrawer(page.isNarrow());
		if (shouldReturnFocus) page.focusDrawerOpener();
	}

	function openSearch() {
		if (!page.isNarrow()) {
			page.focusField();
			return;
		}
		if (drawerOpen) closeDrawer(false);
		searchOpen = true;
		view.openSearch(behind.filter((element) => element !== search));
		page.focusField();
	}

	function closeSearch(shouldReturnFocus) {
		if (!searchOpen) return;
		searchOpen = false;
		view.closeSearch(page.isNarrow() && !drawerOpen);
		dismissSearchResults();
		if (shouldReturnFocus) page.focusSearchOpener();
	}

	view.showTopbar();
	page.onDrawerPress(() => {
		if (drawerOpen) closeDrawer(true);
		else openDrawer(false);
	});

	return {
		closeDrawer,
		closeSearch,
		openDrawer,
		openSearch,
		updateResponsiveLayout,
		isDrawerOpen: () => drawerOpen,
		isSearchOpen: () => searchOpen,
		isLayerOpen: () => drawerOpen || searchOpen,
	};
}
