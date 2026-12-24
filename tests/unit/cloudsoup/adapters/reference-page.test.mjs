import {
	LINK,
	OVERVIEW_SERVICE_LINK,
	SIDE,
	DRAWER,
	TOP_BAR,
	SERVICES,
	SEARCH_OPEN,
	SEARCH,
	MAST,
} from "../../../../src/cloudsoup/consts/page-selectors.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { focusWithoutRing } from "../../../../src/cloudsoup/adapters/reference-page.mjs";
import { buildReadingControls } from "../../../../src/cloudsoup/features/reference/adapters/reading-layout.mjs";
import { mountReference } from "../../../fixtures/cloudsoup/mount-reference.mjs";

it("returns the bound controls by role", (context) => {
	const { document, page } = mountReference(context);
	assert.equal(page.pageDocument, document);
	assert.deepEqual(
		[page.openSearchButton.id, page.servicesButton.id],
		["search-open", "services"],
	);
	for (const [element, selector] of [
		[page.root, "html"],
		[page.siteBar, ".fam"],
		[page.main, "#main"],
		[page.side, "#side"],
		[page.cardNavigationBar, "#bar"],
		[page.topBar, "#top-bar"],
		[page.foot, "#foot"],
		[page.search, "#search"],
		[page.find, "#find"],
		[page.drop, "#drop"],
		[page.readingElement, ".overview"],
		[page.mastheadElement, "#mast"],
		[page.sideMastheadSlot, ".side-column-top"],
		[page.phoneMastheadSlot, ".phone-head-masthead"],
		[page.slot, ".search-slot"],
		[page.app, ".application"],
	])
		assert.equal(element, document.querySelector(selector), selector);
	assert.equal(page.narrowScreenCondition.matches, false);
	assert.equal(page.navigation.type, "navigate");
	assert.equal(page.isReturning, false);
});

it("applies the reading heading's quiet focus until the heading blurs", (context) => {
	const { document, page } = mountReference(context);
	const section = document.getElementById("section");
	const heading = section.querySelector("h2");
	let focus;
	const focusHeading = heading.focus;
	heading.focus = (options) => {
		focus = options;
		focusHeading();
	};
	buildReadingControls(page, {}).focusTargetHeading(section);
	assert.equal(document.activeElement, heading);
	assert.equal(heading.getAttribute("tabindex"), "-1");
	assert.equal(heading.hasAttribute("data-quiet-focus"), true);
	assert.deepEqual(focus, { preventScroll: true });
	heading.emit("blur");
	assert.equal(heading.hasAttribute("data-quiet-focus"), false);
	const link = document.querySelector(".go-side-area");
	focusWithoutRing(link);
	assert.equal(link.hasAttribute("tabindex"), false);
	assert.equal(document.activeElement, link);
});

it("resolves a relative CSS length against the page font and trims the underlying token", (context) => {
	const { page, window } = mountReference(context);
	window.getComputedStyle = () => ({
		fontSize: "16px",
		getPropertyValue: (key) => (key === "--length" ? " 1.5rem " : " 3px "),
	});
	assert.equal(page.readStyleToken("--length"), "1.5rem");
	assert.equal(page.readTokenPixels("--length"), 24);
	assert.equal(page.readTokenPixels("--pixel"), 3);
});

it("reports a nonempty native selection without inventing one", (context) => {
	const { window, page } = mountReference(context);
	assert.equal(page.hasSelection(), false);
	window.getSelection = () => ({ toString: () => "selected text" });
	assert.equal(page.hasSelection(), true);
	window.getSelection = () => ({ toString: () => "" });
	assert.equal(page.hasSelection(), false);
});

it("resolves an encoded reading target inside the view and rejects an unrelated or malformed fragment", (context) => {
	const { document, page } = mountReference(context);
	assert.equal(
		page.readViewFragment("#%73ection"),
		document.getElementById("section"),
	);
	assert.equal(page.readViewFragment("#about-heading"), null);
	assert.equal(page.readViewFragment("#%"), null);
});

it("the shared page selectors keep their delivered values", () => {
	assert.equal(LINK, "a[href]");
	assert.equal(OVERVIEW_SERVICE_LINK, "a.overview-service-link");
	assert.equal(SIDE, "#side");
	assert.equal(DRAWER, "#drawer");
	assert.equal(TOP_BAR, "#top-bar");
	assert.equal(SERVICES, "#services");
	assert.equal(SEARCH_OPEN, "#search-open");
	assert.equal(SEARCH, "#search");
	assert.equal(MAST, "#mast");
});
