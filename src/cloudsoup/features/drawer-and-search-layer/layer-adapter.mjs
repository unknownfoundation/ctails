import { INERT } from "../../adapters/reference-page.mjs";

const TAB_STOPS = 'a[href], button, input, summary, [tabindex="0"]';
const LAYER_STOPS = "a[href], button:not([disabled]), input, summary";

export function readLayerElements(findElement) {
	const openSearchButton = findElement("#search-open");
	return {
		drawer: findElement("#drawer"),
		topbar: findElement("#topbar"),
		servicesButton: findElement("#services"),
		openSearchButton,
		onOpenSearch: (callback) =>
			openSearchButton.addEventListener("click", callback),
	};
}

export function buildPhoneLayers(page) {
	const {
		findElement,
		selectElements,
		browser,
		pageDocument,
		find,
		search,
		side,
		topbar,
		servicesButton,
		openSearchButton,
	} = page;
	const { drawer } = page;
	const behind = [
		findElement(".skip"),
		page.main,
		page.bar,
		search,
		page.foot,
		...topbar.children,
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
		readTopHeight: () => topbar.offsetHeight,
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
