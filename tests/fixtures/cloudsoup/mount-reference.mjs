import { buildReferencePageBindings } from "../../../src/cloudsoup/adapters/reference-page.mjs";
import { buildResponsiveLayout } from "../../../src/cloudsoup/features/layout/layout.mjs";
import { readLayerElements } from "../../../src/cloudsoup/features/drawer-and-search-layer/drawer-and-search-layer.mjs";
import { readMastheadElements } from "../../../src/cloudsoup/features/masthead/masthead.mjs";
import {
	readSearchElements,
	buildSearchLayer,
} from "../../../src/cloudsoup/features/search/search.mjs";
import { buildDrawerSideControls } from "../../../src/cloudsoup/features/reference/reference.mjs";
import { markupWindow } from "./markup-window.mjs";

const controls = `<html><body>
<nav class="fam"><ul></ul></nav>
<div class="application">
	<section id="search" hidden><form><input id="find"><button id="find-clear"></button></form>
		<button id="search-close"></button><p id="search-status"></p>
		<div id="drop" data-part-state="idle" data-part="search-index" data-area="storage">
			<p id="found" data-words="{n} for {q}"></p><div id="results"></div>
			<p class="search-loading" hidden></p>
			<div id="empty" hidden><p class="empty-head">Empty</p><p id="empty-word" data-words="No {word}"></p></div>
			<ul id="no-cards" hidden></ul>
		</div>
	</section>
	<div id="drawer">
		<header id="top-bar" hidden><button id="services" aria-expanded="false"></button><div class="phone-head-masthead"></div><button id="search-open" aria-expanded="false"></button></header>
		<aside class="side" id="side"><div class="side-column-top"><div id="mast" class="masthead-home" data-bowl-names="S3 EBS"><img class="masthead-logo"></div></div><div class="search-slot"></div><div class="list"><ul class="areas"><li class="side-area is-current"><a class="go-side-area" href="#section" aria-current="page">Storage</a></li></ul></div></aside>
	</div>
	<main id="main"><article class="overview"><section id="section"><h2>Section</h2></section></article></main>
	<nav id="bar" hidden></nav>
	<footer id="foot"><button class="about-open" hidden></button></footer>
</div>
<dialog id="about"><h2 id="about-heading">About</h2><button data-do="close"></button></dialog>
<div id="page-notices"><div class="page-notice"><span class="notice-words"></span><button>Retry</button><button>Close</button><button>OK</button></div><p role="alert"></p><p role="status"></p></div>
</body></html>`;

export const mountReference = (
	_context,
	{
		html = controls,
		address = "cloudsoup/index.html",
		isNarrow = false,
		searchIndex = { areas: [], uncovered: [] },
	} = {},
) => {
	const mounted = markupWindow({
		html,
		state: address,
		isNarrow,
		navigationType: "navigate",
		searchIndex,
	});
	const { document, window } = mounted;
	const query = window.matchMedia();
	window.matchMedia = () => query;
	document.defaultView = window;
	const keyboard = {};
	document.addEventListener("keydown", (event) => {
		keyboard.input?.(event);
		if (event.key === "Tab") keyboard.focus?.(event);
		if (event.key === "Escape" && keyboard.close?.()) event.preventDefault?.();
	});
	const commands = {
		observeInput: (callback) => {
			keyboard.input = callback;
		},
		observeFocus: (callback) => {
			const previous = keyboard.focus;
			keyboard.focus = (event) => {
				previous?.(event);
				callback(event);
			};
		},
		registerCloser: (callback) => {
			keyboard.close = callback;
		},
	};
	const notices = () => window.notices;
	const services = {
		keyboard: commands,
		notices,
		bindKeyboard: () => undefined,
		bindPageNotices: () => undefined,
		bindScrollbarRoom() {
			new window.MutationObserver().observe();
		},
		bindSiteBar() {
			new window.MutationObserver().observe();
		},
	};
	const page = buildReferencePageBindings(window, notices, (pageInputs) => {
		const read = pageInputs.readReferenceElement;
		const featurePage = Object.assign(
			pageInputs,
			readLayerElements(read),
			readMastheadElements(read),
			readSearchElements(read),
		);
		featurePage.searchLayer = buildSearchLayer(featurePage);
		featurePage.drawerSide = buildDrawerSideControls(featurePage);
		featurePage.layout = buildResponsiveLayout(
			featurePage.narrowScreenCondition,
			featurePage.browser,
		);
		return featurePage;
	});
	return { ...mounted, page, services };
};
