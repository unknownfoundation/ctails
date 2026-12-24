// The features share the handles of the single loaded page.
import { MAIN, BAR, APPLICATION, SIDE } from "../consts/page-selectors.mjs";
import { applyFocusReturn } from "../../shared/keyboard/focus-ring.mjs";
import { readScreenCondition } from "../../shared/adapters/screen.mjs";
import { readFragmentId } from "../../shared/addresses/read-fragment-id.mjs";
import { readSiteBar } from "../../shared/navigation/bind-site-bar.mjs";
import { readPageFoot } from "../../shared/navigation/foot-controls.mjs";

import { parseCssTokenPixels } from "../../shared/adapters/style-tokens.mjs";

export const BACK_FORWARD = "back_forward";

export const focusWithoutRing = (element) => {
	if (
		!(
			element.hasAttribute("tabindex") ||
			element.matches("a[href], button, summary, input")
		)
	)
		element.setAttribute("tabindex", "-1");
	applyFocusReturn(element, { quiet: true });
};

export const buildReferencePageBindings = (
	browser,
	notices,
	connectFeatures,
) => {
	const pageDocument = browser.document;
	const root = pageDocument.documentElement;
	const readReferenceElement = (selector, element = pageDocument) =>
		element.querySelector(selector);
	const listReferenceElements = (selector, element = pageDocument) =>
		Array.from(element.querySelectorAll(selector));
	const main = readReferenceElement(MAIN);
	if (!main) return null;
	const readComputedStyle = (element) => browser.getComputedStyle(element);
	const readStyleToken = (name) =>
		readComputedStyle(root).getPropertyValue(name).trim();
	const readTokenPixels = (name) =>
		parseCssTokenPixels(readStyleToken(name), readComputedStyle(root).fontSize);
	const navigation = browser.performance.getEntriesByType("navigation")[0];
	const isReturning =
		navigation.type === BACK_FORWARD || navigation.type === "reload";
	const readingElement = readReferenceElement(
		".overview, article.soup-service",
		main,
	);
	const readViewFragment = (hash) => {
		const id = readFragmentId(hash);
		const element = id ? pageDocument.getElementById(id) : null;
		return element &&
			element !== readingElement &&
			readingElement.contains(element)
			? element
			: null;
	};
	return connectFeatures({
		readReferenceElement,
		listReferenceElements,
		readStyleToken,
		readTokenPixels,
		readComputedStyle,
		browser,
		pageDocument,
		root,
		navigation,
		isReturning,
		main,
		readingElement,
		readViewFragment,
		hasSelection: () => Boolean(browser.getSelection().toString()),
		narrowScreenCondition: readScreenCondition(
			"--condition-under-desktop",
			browser,
		),
		siteBar: readSiteBar(readReferenceElement),
		side: readReferenceElement(SIDE),
		cardNavigationBar: readReferenceElement(BAR),
		foot: readPageFoot(readReferenceElement),
		app: readReferenceElement(APPLICATION),
		notices,
	});
};
