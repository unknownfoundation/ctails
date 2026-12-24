// These selectors identify the same page elements across the joined navigation and search scripts.
import { readFragmentId } from "../../shared/addresses/read-fragment-id.mjs";

export const RESULTS = "#results";

export const ABOUT_OPEN = ".about-open";

export const INERT = "[inert]";

export const AREA_LINK = ".go-aa";

export const GROUP_SQUARE = ".ov-grp";

export const LINK = "a[href]";

export const OVERVIEW_SERVICE_ROW = ".ov-svc";

const REFERENCE_VIEW = ".overview, article.soup-svc";

export const MARKS = ".marks";

export const ROW_BUTTON = ".row-btn";

export const PANEL = '.panel, .source-list li[data-kind="cost"]';

const ROW_HEADS = ".row-btn, h2, h3, h4";

export const COMPARISON_FRAME = ".tframe";

export const OVERVIEW_SERVICE_LINK = "a.ov-name";

// the view's name: a card's page's h1, an area's plate's h2
export const VIEW_NAME = "h1, h2";

export let pageDocument;

export let root;

// A page the reader comes back to (Back, Forward, a reload) stands where the browser restores it; landing at the top
// or at the target of the address is for a page opened anew, and would undo the restoring.
const RETURNING_TYPES = ["back_forward", "reload"];

export let navigation;

export let isReturning;

export const $ = (s, element) => (element || pageDocument).querySelector(s);

export const $$ = (s, element) =>
	Array.prototype.slice.call((element || pageDocument).querySelectorAll(s));

export const css = (name) =>
	getComputedStyle(root).getPropertyValue(name).trim();

export const px = (name) => {
	const tokenValue = css(name),
		numericValue = parseFloat(tokenValue);
	return /rem$/.test(tokenValue)
		? numericValue * parseFloat(getComputedStyle(root).fontSize)
		: numericValue;
};

export let siteBar;

export let main;

export let side;

export let bar;

export let topbar;

export let foot;

export let servicesButton;

export let search;

export let find;

export let results;

export let openSearchButton;

export let closeSearchButton;

export let drop;

export let found;

export let searchStatus;

export let empty;

export let emptyWord;

export let clearSearchButton;

export let noCards;

export let view;

export let narrow;

export let mastheadElement;

export let sideMastheadSlot;

export let phoneMastheadSlot;

export let slot;

export let app;

export const hasSelection = () => {
	const s = window.getSelection?.();
	return !!s?.toString();
};

// the element of the view an anchor names: a thing inside the view; none for no anchor, the view itself or a thing
// the view does not hold
export function resolveViewFragment(hash) {
	const id = readFragmentId(hash);
	const element = id ? pageDocument.getElementById(id) : null;
	return element && element !== view && view.contains(element) ? element : null;
}

// focus moved by the script: no ring ([data-quiet] in the stylesheet) until the element loses it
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

export function focusTargetHeading(target) {
	const section = target.classList.contains("section-alias")
		? target.parentElement
		: target;
	focusWithoutRing($(ROW_HEADS, section) || section);
}

export function initializeReferencePage() {
	pageDocument = document;
	root = pageDocument.documentElement;
	navigation = performance.getEntriesByType("navigation")[0];
	isReturning = !!navigation && RETURNING_TYPES.indexOf(navigation.type) !== -1;
	siteBar = $(".fam");
	main = $("#main");
	side = $("#side");
	bar = $("#bar");
	topbar = $("#topbar");
	foot = $("#foot");
	servicesButton = $("#services");
	search = $("#search");
	find = $("#find");
	results = $(RESULTS);
	openSearchButton = $("#search-open");
	closeSearchButton = $("#search-close");
	drop = $("#drop");
	found = $("#found");
	searchStatus = $("#search-status");
	empty = $("#empty");
	emptyWord = $("#empty-word");
	clearSearchButton = $("#find-clear");
	noCards = $("#no-cards");
	// An area or a card supplies the current view.
	view = $(REFERENCE_VIEW, main);
	narrow = window.matchMedia(
		getComputedStyle(pageDocument.documentElement)
			.getPropertyValue("--q-narrow")
			.trim(),
	);
	mastheadElement = $("#mast");
	sideMastheadSlot = $(".side-column-top");
	phoneMastheadSlot = $(".phone-head-masthead");
	slot = $(".search-slot");
	app = $(".app");
}
