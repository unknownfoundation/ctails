import {
	DRAWER,
	TOP_BAR,
	SERVICES,
	SEARCH_OPEN,
} from "../../consts/page-selectors.mjs";
const INERT = "[inert]";

const TAB_STOPS = 'a[href], button, input, summary, [tabindex="0"]';
const LAYER_STOPS = "a[href], button:not([disabled]), input, summary";

export function readLayerElements(findElement) {
	const openSearchButton = findElement(SEARCH_OPEN);
	return {
		drawer: findElement(DRAWER),
		topBar: findElement(TOP_BAR),
		servicesButton: findElement(SERVICES),
		openSearchButton,
		onOpenSearch: (callback) =>
			openSearchButton.addEventListener("click", callback),
	};
}

export function buildDrawerAndSearchLayers(page) {
	const {
		findElement,
		selectElements,
		browser,
		pageDocument,
		find,
		search,
		side,
		topBar,
		servicesButton,
		openSearchButton,
	} = page;
	const { drawer } = page;
	const behind = [
		findElement(".skip"),
		page.main,
		page.cardNavigationBar,
		search,
		page.foot,
		...topBar.children,
		side,
	].filter(Boolean);
	const isVisibleStop = (element) =>
		!element.closest(INERT) && element.getClientRects().length > 0;
	return {
		drawer,
		behind,
		find,
		search,
		side,
		servicesButton,
		isNarrow: page.layout?.isNarrow,
		readTopHeight: () => topBar.offsetHeight,
		readFocus: () => pageDocument.activeElement,
		...page.searchLayer,
		...page.drawerSide,
		readTabStops: (isSearchOpen) =>
			selectElements(TAB_STOPS, isSearchOpen ? search : pageDocument).filter(
				(element) =>
					element.tabIndex >= 0 && !element.disabled && isVisibleStop(element),
			),
		readLayerStops: (layer) =>
			selectElements(LAYER_STOPS, layer).filter(isVisibleStop),
		readNoticeStops: () => page.notices().controls(),
		focus: (element) => element.focus(),
		focusSearchOpener: () => openSearchButton.focus(),
		focusDrawerOpener: () => servicesButton.focus(),
		onDrawerPress: (callback) =>
			servicesButton.addEventListener("click", callback),
		nextFrame: (callback) => browser.requestAnimationFrame(callback),
	};
}
