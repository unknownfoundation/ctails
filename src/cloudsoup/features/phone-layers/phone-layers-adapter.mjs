import {
	focusWithoutRing,
	INERT,
	LINK,
} from "../../adapters/reference-page.mjs";

const TAB_STOPS = 'a[href], button, input, summary, [tabindex="0"]';
const LAYER_STOPS = "a[href], button:not([disabled]), input, summary";

export function connectPhoneLayers(page) {
	const {
		$,
		$$,
		browser,
		pageDocument,
		find,
		drop,
		search,
		side,
		topbar,
		servicesButton,
		openSearchButton,
	} = page;
	const drawer = $("#drawer");
	const behind = [
		$(".skip"),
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
		isNarrow: () => page.narrow.matches,
		readTopHeight: () => topbar.offsetHeight,
		readFocus: () => pageDocument.activeElement,
		readQuery: () => find.value,
		readResultLinks: () => $$(LINK, drop),
		isResult: (element) => drop.contains(element),
		readTabStops: (isSearchOpen) =>
			$$(TAB_STOPS, isSearchOpen ? search : pageDocument).filter(
				(element) =>
					element.tabIndex >= 0 && !element.disabled && isVisibleStop(element),
			),
		readLayerStops: (layer) => $$(LAYER_STOPS, layer).filter(isVisibleStop),
		readNoticeStops: () => page.notices().controls(),
		focus: (element) => element.focus(),
		focusField: () => find.focus(),
		focusSearchOpener: () => openSearchButton.focus(),
		focusDrawerOpener: () => servicesButton.focus(),
		readDrawerLink: () =>
			$('a.go[aria-current="page"]', side) ||
			$(".aa.is-current > .go-aa", side),
		scrollDrawer: () => {
			side.scrollTop = 0;
		},
		focusDrawerLink(link) {
			link.scrollIntoView({ block: "nearest" });
			focusWithoutRing(link);
		},
		onDrawerPress: (callback) =>
			servicesButton.addEventListener("click", callback),
		nextFrame: (callback) => browser.requestAnimationFrame(callback),
	};
}
