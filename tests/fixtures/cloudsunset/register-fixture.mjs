import {
	bindRegisterControls,
	bindRegisterSearch,
	startRegisterPage,
} from "../../../src/cloudsunset/features/register/register.mjs";
import { buildLayout } from "../../../src/cloudsunset/features/layout/layout.mjs";
import { readRawWord } from "../../../src/cloudsunset/build/content/locales.mjs";
import { listWebSearchDatedEntryWords } from "../../../src/shared/build/web-search-words.mjs";
import { builtDocument } from "../shared/built-document.mjs";
import { installBrowserGlobals } from "../../support/shared/install-browser-globals.mjs";

const groups = [
	{ id: "ends-january", first: "2027-01-01", last: "2027-01-06" },
];
const words = {
	start: "2027-01-01",
	span: 8,
	checkedOn: "2027-01-02",
	months: ["Jan"],
	near: 1,
	mid: 3,
	next: 1,
	nightShare: 0.5,
	ends_all: ["2027-01-04", "2027-01-06"],
	groups,
	keys: {
		ends: "row.ends",
		ended: "status.ended",
		periodEnds: "group.ends",
		periodEnded: "group.ended",
	},
	anchors: { "public-%": "old-service" },
	day: "{day} {month} {year}",
	monthYear: "{month} {year}",
	range: "{first} to {last}",
	ends: "ends",
	ended: "ended",
	periodEnds: "end in",
	periodEnded: "ended in",
	inOneDay: "one day",
	inDays: "{count} days",
	goneBy: "{count} ended by {date}",
	foundOne: "{n} match",
	foundMany: "{n} matches",
	none: "No matches for {q}",
	asOf: "As of {date}",
	webSearch: Object.fromEntries(
		listWebSearchDatedEntryWords().map((key) => [key, readRawWord(key)]),
	),
};
const row = (
	id,
	name,
	end,
) => `<li><div class="row" id="${id}" data-end="${end}">
	<div class="row-head"><span class="row-name">${name}</span>
	<span class="row-when"><span class="date-label">ends</span> <time>4 Jan 2027</time></span>
	<span class="days-left"></span><button class="row-knob" aria-expanded="false"></button></div>
	<div class="card"><a data-web-search="entry" href="https://example.test/">Search the web</a></div></div></li>`;
const empty = '<ol class="rows"></ol>';
const markup = `<html><body>
	<a class="fam-item" href="../">Family</a><button class="about-open">About</button>
	<dialog id="about"><h2>About</h2><button data-do="close">Close</button></dialog>
	<main>
	<div class="masthead-large"><button class="masthead-logo"><span class="masthead-sun"></span></button></div>
	<div class="sky-stage"><div class="sun-disc"></div><div class="hero-heron"></div></div>
	<div class="dial" hidden><input id="when" value="1"><span id="plate"><time data-now></time></span><button id="back" disabled>Checked day</button></div>
	<ol class="next-list"><li data-end="2027-01-04"><a class="next-name" href="#old-service">Old Service</a><span class="days-left"></span></li><li class="next-none" hidden></li></ol>
	<div class="cell" data-group="ends-january"><div class="cell-facts"><span class="cell-count">2</span> <span class="cell-in">end in</span> <span class="cell-when">January</span></div><button hidden class="cell-press" data-to="2027-01-06"><span class="cell-facts">Move</span></button></div>
	<span data-count="gone">0</span><span class="gone-date" data-label="tile.by"><time data-now></time></span>
	<div id="finder"><form class="find"><input id="find-input"><p class="find-status"></p></form><aside id="find-empty" hidden><button class="find-clear">Clear</button></aside></div>
	<aside hidden id="entry-context"><b class="entry-context-title"></b><span class="entry-context-meaning"></span><button class="entry-context-back">Back</button></aside>
	<section class="section" id="end-date-set"><header class="section-head"><span class="section-drawing"></span><h2>End date set</h2><p class="section-meaning">Dated retirements</p></header>
	<section class="entry-group" id="ends-january"><span class="group-count">2</span><span class="entry-group-when">January</span><ol class="rows">
	${row("old-service", "Old Service", "2027-01-04")}${row("new-service", "New Service", "2027-01-06")}</ol></section></section>
	<section class="section" id="shut-down"><header class="section-head"><h2>Ended</h2><p class="section-meaning">Past retirements</p></header>
	<details class="gone-by" hidden><summary class="gone-by-words"></summary>${empty}</details></section>
	<section class="section" id="version-deadlines"><div class="section-lists"></div><section class="entry-group" id="versions-ahead"><span class="entry-group-when"></span>${empty}</section><section id="versions-none"></section></section>
	</main>
	<div class="close-heron"></div><script type="application/json" id="sunset-words">${JSON.stringify(words)}</script>
</body></html>`;

export function registerFixture(
	test,
	{
		address = "",
		animate = false,
		reducedMotion = false,
		observes = false,
		loaded = true,
		globals = false,
		html = markup,
	} = {},
) {
	const document = builtDocument(html);
	const location = new URL(`https://sunset.example/${address}`);
	const find = (selector) => document.querySelector(selector);
	const select = (id) => document.getElementById(id);
	const frames = [];
	const timers = [];
	const landings = [];
	const properties = new Map();
	const media = new EventTarget();
	media.matches = true;
	const listeners = new Map();
	const observers = [];
	const mutationObservers = [];
	let settleFonts;
	document.readyState = loaded ? "complete" : "loading";
	document.fonts = {
		ready: new Promise((resolve) => {
			settleFonts = resolve;
		}),
	};
	document.documentElement.style.setProperty = (property, value) =>
		properties.set(property, value);
	for (const target of document.querySelectorAll(".row, .section, #finder")) {
		target.scrollIntoView = ({ block }) => landings.push([target.id, block]);
	}
	class IntersectionObserver {
		constructor(receive, options) {
			this.receive = receive;
			this.options = options;
			this.targets = [];
			observers.push(this);
		}
		observe(target) {
			this.targets.push(target);
		}
	}
	const addEventListener = (name, listen) => listeners.set(name, listen);
	const window = {
		addEventListener,
		setTimeout: (callback, delay) => timers.push({ callback, delay }),
		...(observes ? { IntersectionObserver } : {}),
	};
	const browser = {
		document,
		location,
		window,
		readAddressDay: (key) => location.searchParams.get(key),
		clearEntryFragment: () => {
			location.hash = "";
		},
		history: {
			replaceState: (_state, _title, url) => {
				location.href = new URL(url, location);
			},
		},
		getSelection: () => "",
		matchMedia: () => media,
		getComputedStyle: () => ({
			animationName: animate ? "enter" : "none",
			getPropertyValue: (name) => {
				if (name === "--motion-preference") {
					if (reducedMotion) {
						return "reduce";
					}
					return "full";
				}
				return "(min-width: 64rem)";
			},
		}),
		requestAnimationFrame: (frame) => frames.push(frame),
		addEventListener,
		MutationObserver: class {
			constructor(receive) {
				this.receive = receive;
				mutationObservers.push(this);
			}
			observe(target, options) {
				this.target = target;
				this.options = options;
			}
		},
		IntersectionObserver,
	};
	if (globals) installBrowserGlobals(test, browser);
	const settings = {
		reviewQuery: location.searchParams,
		params: { at: "at", q: "q", walk: "walk", peck: "peck", dialog: "dialog" },
		familyBindings: [],
		productBindings: [],
	};
	function emit(target, type, fields = {}) {
		const event = { type, target, preventDefault: () => undefined, ...fields };
		for (const listen of target.listeners.get(type) ?? []) listen(event);
	}
	return {
		document,
		browser,
		location,
		settings,
		find,
		select,
		frames,
		timers,
		properties,
		media,
		emit,
		landings,
		observers,
		mutationObservers,
		listeners,
		bindRegister(showScene, onAddressChange) {
			startRegisterPage(settings, showScene, browser);
			bindRegisterControls(buildLayout(browser), onAddressChange);
			bindRegisterSearch();
		},
		settleFonts: async () => {
			settleFonts();
			await document.fonts.ready;
		},
	};
}

export function setupRegister(test, options) {
	const page = registerFixture(test, options);
	page.bindRegister();
	return page;
}
