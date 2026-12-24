import { startReferencePage } from "../../../src/cloudsoup/adapters/reference-page.mjs";
import { buildReferenceFeatures } from "../../../src/cloudsoup/app.mjs";
import { markupWindow } from "./markup-window.mjs";

const controls = `<html><body>
<a href="#main" class="skip">Skip</a>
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
		<aside id="side"><div class="side-column-top"><div id="mast" class="masthead-home" data-bowl-names="S3 EBS"><img class="masthead-logo"></div></div><div class="search-slot"></div></aside>
	</div>
	<main id="main"><article class="overview"><section id="section"><h2>Section</h2></section></article></main>
	<nav id="bar" hidden></nav>
	<footer id="foot"><button class="about-open" hidden></button></footer>
</div>
<dialog id="about"><h2 id="about-heading">About</h2><button data-do="close"></button></dialog>
<div id="page-notices"><div class="page-notice"><span class="notice-words"></span><button>Retry</button><button>Close</button><button>OK</button></div><p role="alert"></p><p role="status"></p></div>
</body></html>`;

export function mountReference(
	_context,
	{
		html = controls,
		address = "cloudsoup/index.html",
		isNarrow = false,
		searchIndex = { areas: [], uncovered: [] },
	} = {},
) {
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
	window.ResizeObserver = class {
		observe = () => undefined;
	};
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
	const page = startReferencePage(window, notices, buildReferenceFeatures);
	return { ...mounted, page, services };
}
