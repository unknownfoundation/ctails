// The features share the handles of the single loaded page.
import { readFragmentId } from "../../shared/addresses/read-fragment-id.mjs";
import { readPageNotices } from "../../shared/windows/page-notices.mjs";

export const RESULTS = "#results";
export const INERT = "[inert]";
export const LINK = "a[href]";
export const OVERVIEW_SERVICE_LINK = "a.ov-name";
export const BACK_FORWARD = "back_forward";

export function focusWithoutRing(element) {
	if (!element) return;
	if (
		!element.hasAttribute("tabindex") &&
		!element.matches("a[href], button, summary, input")
	)
		element.setAttribute("tabindex", "-1");
	element.setAttribute("data-quiet", "");
	element.addEventListener("blur", function off() {
		element.removeAttribute("data-quiet");
		element.removeEventListener("blur", off);
	});
	element.focus({ preventScroll: true });
}

export function initializeReferencePage(
	browser = window,
	notices = readPageNotices,
) {
	const pageDocument = browser.document;
	const root = pageDocument.documentElement;
	const $ = (selector, element = pageDocument) =>
		(element || pageDocument).querySelector(selector);
	const $$ = (selector, element = pageDocument) =>
		Array.from((element || pageDocument).querySelectorAll(selector));
	const main = $("#main");
	if (!main) return null;
	const computedStyle = (element) => browser.getComputedStyle(element);
	const css = (name) => computedStyle(root).getPropertyValue(name).trim();
	const px = (name) => {
		const tokenValue = css(name);
		const numericValue = parseFloat(tokenValue);
		return /rem$/.test(tokenValue)
			? numericValue * parseFloat(computedStyle(root).fontSize)
			: numericValue;
	};
	const navigation = browser.performance.getEntriesByType("navigation")[0];
	const isReturning =
		navigation?.type === BACK_FORWARD || navigation?.type === "reload";
	const view = $(".overview, article.soup-svc", main);
	const resolveViewFragment = (hash) => {
		const id = readFragmentId(hash);
		const element = id ? pageDocument.getElementById(id) : null;
		return element && element !== view && view.contains(element)
			? element
			: null;
	};
	return {
		$,
		$$,
		css,
		px,
		computedStyle,
		browser,
		pageDocument,
		root,
		navigation,
		isReturning,
		main,
		view,
		resolveViewFragment,
		hasSelection: () => Boolean(browser.getSelection?.()?.toString()),
		narrow: browser.matchMedia(css("--q-narrow")),
		siteBar: $(".fam"),
		side: $("#side"),
		bar: $("#bar"),
		topbar: $("#topbar"),
		foot: $("#foot"),
		servicesButton: $("#services"),
		search: $("#search"),
		find: $("#find"),
		openSearchButton: $("#search-open"),
		drop: $("#drop"),
		mastheadElement: $("#mast"),
		sideMastheadSlot: $(".side-column-top"),
		phoneMastheadSlot: $(".phone-head-masthead"),
		slot: $(".search-slot"),
		app: $(".app"),
		notices,
	};
}
