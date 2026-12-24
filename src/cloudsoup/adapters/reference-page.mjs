// The features share the handles of the single loaded page.
import { readScreenCondition } from "../../shared/adapters/screen.mjs";
import { readFragmentId } from "../../shared/addresses/read-fragment-id.mjs";
import { readSiteBar } from "../../shared/navigation/bind-site-bar.mjs";
import { readPageFoot } from "../../shared/navigation/foot-controls.mjs";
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
	element.addEventListener("blur", function onBlur() {
		element.removeAttribute("data-quiet");
		element.removeEventListener("blur", onBlur);
	});
	element.focus({ preventScroll: true });
}

export function startReferencePage(
	browser = window,
	notices = readPageNotices,
	connectFeatures,
) {
	const pageDocument = browser.document;
	const root = pageDocument.documentElement;
	const findElement = (selector, element = pageDocument) =>
		(element || pageDocument).querySelector(selector);
	const selectElements = (selector, element = pageDocument) =>
		Array.from((element || pageDocument).querySelectorAll(selector));
	const main = findElement("#main");
	if (!main) return null;
	const readComputedStyle = (element) => browser.getComputedStyle(element);
	const readStyleToken = (name) =>
		readComputedStyle(root).getPropertyValue(name).trim();
	const calculateTokenPixels = (name) => {
		const tokenValue = readStyleToken(name);
		const numericValue = parseFloat(tokenValue);
		return /rem$/.test(tokenValue)
			? numericValue * parseFloat(readComputedStyle(root).fontSize)
			: numericValue;
	};
	const navigation = browser.performance.getEntriesByType("navigation")[0];
	const isReturning =
		navigation?.type === BACK_FORWARD || navigation?.type === "reload";
	const view = findElement(".overview, article.soup-svc", main);
	const resolveViewFragment = (hash) => {
		const id = readFragmentId(hash);
		const element = id ? pageDocument.getElementById(id) : null;
		return element && element !== view && view.contains(element)
			? element
			: null;
	};
	return connectFeatures({
		findElement,
		selectElements,
		readStyleToken,
		calculateTokenPixels,
		readComputedStyle,
		browser,
		pageDocument,
		root,
		navigation,
		isReturning,
		main,
		view,
		resolveViewFragment,
		hasSelection: () => Boolean(browser.getSelection?.()?.toString()),
		narrow: readScreenCondition("--q-under-desktop", browser),
		siteBar: readSiteBar(findElement),
		side: findElement("#side"),
		bar: findElement("#bar"),
		foot: readPageFoot(findElement),
		app: findElement(".app"),
		notices,
	});
}
