import {
	DRAWER,
	TOP_BAR,
	SERVICES,
	SEARCH_OPEN,
} from "../../consts/page-selectors.mjs";

const INERT = "[inert]";

const TAB_STOPS = 'a[href], button, input, summary, [tabindex="0"]';

const LAYER_STOPS = "a[href], button:not([disabled]), input, summary";

const isVisibleStop = (element) =>
	!element.closest(INERT) && element.getClientRects().length > 0;

export const readLayerElements = (readReferenceElement) => {
	const openSearchButton = readReferenceElement(SEARCH_OPEN);
	return {
		drawer: readReferenceElement(DRAWER),
		topBar: readReferenceElement(TOP_BAR),
		servicesButton: readReferenceElement(SERVICES),
		openSearchButton,
		onOpenSearch: (callback) =>
			openSearchButton.addEventListener("click", callback),
	};
};

export const buildDrawerAndSearchLayers = (page) => {
	const {
		listReferenceElements,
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
		page.main,
		page.cardNavigationBar,
		search,
		page.foot,
		...topBar.children,
		side,
	].filter(Boolean);
	return {
		drawer,
		behind,
		find,
		search,
		side,
		servicesButton,
		isNarrow: page.layout.isNarrow,
		readTopHeight: () => topBar.offsetHeight,
		readFocus: () => pageDocument.activeElement,
		...page.searchLayer,
		...page.drawerSide,
		readTabStops: (isSearchOpen) =>
			listReferenceElements(
				TAB_STOPS,
				isSearchOpen ? search : pageDocument,
			).filter(
				(element) =>
					element.tabIndex >= 0 && !element.disabled && isVisibleStop(element),
			),
		readLayerStops: (layer) =>
			listReferenceElements(LAYER_STOPS, layer).filter(isVisibleStop),
		readNoticeStops: () => page.notices().controls(),
		focus: (element) => element.focus(),
		focusSearchOpener: () => openSearchButton.focus(),
		focusDrawerOpener: () => servicesButton.focus(),
		onDrawerPress: (callback) =>
			servicesButton.addEventListener("click", callback),
		nextFrame: (callback) => browser.requestAnimationFrame(callback),
	};
};
