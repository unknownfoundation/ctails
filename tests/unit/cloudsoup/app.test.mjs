import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { startPage } from "../../../src/cloudsoup/app.mjs";
import soupKeyboard from "../../../src/cloudsoup/config/keyboard.mjs";
import { buildRenderedSearchIndex } from "../../../src/cloudsoup/features/search/search.mjs";
import familyKeyboard from "../../../src/shared/config/keyboard.mjs";
import { bindKeyboard } from "../../../src/shared/keyboard/keyboard.mjs";
import { bindSiteBar } from "../../../src/shared/navigation/bind-site-bar.mjs";
import { bindScrollbarRoom } from "../../../src/shared/windows/bind-scrollbar-room.mjs";
import { mountReference } from "../../fixtures/cloudsoup/mount-reference.mjs";
import { installBrowserGlobals } from "../../support/shared/install-browser-globals.mjs";

const params = {
	load: "load",
	drawer: "drawer",
	dialog: "dialog",
	search: "search",
	q: "q",
};

const start = ({ window, services }, query = "") => {
	startPage(
		{
			familyBindings: [],
			productBindings: [],
			reviewQuery: new URLSearchParams(query),
			params,
		},
		window,
		services,
	);
};

it("starts the plain area's bowl entrance after showing the page controls", (context) => {
	const { document, window, services } = mountReference(context, {});
	const callbacks = [];
	window.setTimeout = (callback) => callbacks.push(callback);
	const logo = document.querySelector(".masthead-logo");
	Object.assign(logo, {
		offsetWidth: 72,
		offsetHeight: 72,
		offsetLeft: 0,
		offsetTop: 0,
	});
	startPage(
		{
			familyBindings: [],
			productBindings: [],
			reviewQuery: new URLSearchParams(),
			params: {},
		},
		window,
		services,
	);
	assert.equal(document.getElementById("top-bar").hidden, false);
	assert.equal(document.querySelector(".soup-bits"), null);
	assert.equal(callbacks.length, 1);
	callbacks[0]();
	assert.deepEqual(
		document.querySelectorAll(".soup-bits b").map((node) => node.textContent),
		["S3", "EBS"],
	);
});

it("opens the addressed drawer, then lets the native About sheet take over", (context) => {
	const { document, window, services } = mountReference(context, {
		isNarrow: true,
	});
	const drawer = document.getElementById("drawer");
	const transitions = [];
	const assign = drawer.setAttribute;
	drawer.setAttribute = (name, value) => {
		if (name === "data-window-open") transitions.push("drawer opened");
		assign(name, value);
	};
	startPage(
		{
			familyBindings: [],
			productBindings: [],
			reviewQuery: new URLSearchParams("drawer=open&dialog=about"),
			params: { drawer: "drawer", dialog: "dialog", search: "search", q: "q" },
		},
		window,
		services,
	);
	assert.deepEqual(transitions, ["drawer opened"]);
	assert.equal(drawer.hasAttribute("data-window-open"), false);
	assert.equal(document.getElementById("about").open, true);
	assert.equal(document.activeElement.id, "about-heading");
});

it("opens and focuses search for an addressed query without a separate open flag", (context) => {
	const { document, window, services } = mountReference(context, {
		isNarrow: true,
	});
	startPage(
		{
			familyBindings: [{ action: "closeTopLayer", keys: ["Escape"] }],
			productBindings: [],
			reviewQuery: new URLSearchParams("q=archive"),
			params: { drawer: "drawer", dialog: "dialog", search: "search", q: "q" },
		},
		window,
		services,
	);
	const search = document.getElementById("search");
	assert.equal(search.hasAttribute("data-window-open"), true);
	assert.equal(document.activeElement.id, "find");
	assert.equal(document.activeElement.value, "archive");
	document.emit("keydown", {
		key: "Escape",
		target: document.activeElement,
		preventDefault: () => undefined,
	});
	assert.equal(search.hasAttribute("data-window-open"), false);
	assert.equal(document.activeElement.id, "search-open");
});

it("the started page reserves scrollbar room and inhibits the family bar while the drawer is open", (test) => {
	const fixture = mountReference(test, { isNarrow: true });
	const { document, services } = fixture;
	const observers = [];
	const root = document.documentElement;
	const select = document.querySelector.bind(document);
	document.querySelector = (selector) =>
		selector ===
		"[data-window-open], dialog[open]:not(:modal,.dialog-sheet-reading)"
			? select("[data-window-open]")
			: select(selector);
	root.scrollHeight = 1000;
	root.clientHeight = 800;
	installBrowserGlobals(test, {
		document,
		MutationObserver: class {
			constructor(callback) {
				observers.push(callback);
			}
			observe = () => undefined;
		},
	});
	services.bindScrollbarRoom = bindScrollbarRoom;
	services.bindSiteBar = bindSiteBar;
	start(fixture, "drawer=open");
	for (const observe of observers) observe();
	assert.equal(root.hasAttribute("data-page-scrolls"), true);
	const bar = document.querySelector(".fam > ul");
	assert.equal(bar.inert, true);
	document.getElementById("drawer").removeAttribute("data-window-open");
	root.scrollHeight = 800;
	for (const observe of observers) observe();
	assert.equal(bar.inert, false);
	assert.equal(root.hasAttribute("data-page-scrolls"), false);
});

it("registers no keyboard bindings when the reference page is absent", (context) => {
	const fixture = mountReference(context, {
		html: "<html><body></body></html>",
	});
	fixture.services.bindKeyboard = () =>
		assert.fail("bound keyboard without the reference page");
	start(fixture);
});

it("closes phone search when a result follows a local section", async (context) => {
	const fixture = mountReference(context, {
		isNarrow: true,
		searchIndex: {
			areas: [
				{
					id: "storage",
					name: { ref: "area", text: "Storage" },
					headingId: "results-storage",
					cycle: 1,
					cards: [
						{
							names: "archive",
							definition: "",
							html: '<li><a href="#section">Section</a></li>',
						},
					],
				},
			],
			uncovered: [],
		},
	});
	fixture.document.getElementById("drop").dataset.home = "index.html";
	start(fixture, "q=archive");
	await setImmediate();
	const { document } = fixture;
	const search = document.getElementById("search");
	const link = document.querySelector("#results a[href]");
	assert.ok(link);
	assert.equal(search.hasAttribute("data-window-open"), true);
	document.click(link);
	assert.equal(search.hasAttribute("data-window-open"), false);
	assert.equal(document.getElementById("find").value, "");
});

it("keeps the addressed fragment from scrolling on load beneath an open drawer", (context) => {
	const fixture = mountReference(context, {
		isNarrow: true,
		address: "cloudsoup/index.html#section",
	});
	const scroll = [];
	fixture.document.getElementById("section").scrollIntoView = (position) =>
		scroll.push(position);
	start(fixture, "drawer=open");
	scroll.length = 0;
	fixture.events.get("load")[0]();
	assert.deepEqual(scroll, []);
});

const typeQueryThenCrossWidth = (context, { isNarrow }) => {
	const fixture = mountReference(context, { isNarrow });
	let change;
	fixture.page.narrowScreenCondition.addEventListener = (_event, callback) => {
		change = callback;
	};
	start(fixture);
	const { document, page } = fixture;
	const field = document.getElementById("find");
	field.value = "archive";
	field.emit("input");
	return {
		document,
		field,
		crossWidth() {
			page.narrowScreenCondition.matches = isNarrow === false;
			change();
		},
	};
};

it("reprojects a query into the desktop column at a width change", (context) => {
	const { document, crossWidth } = typeQueryThenCrossWidth(context, {
		isNarrow: true,
	});
	assert.equal(document.documentElement.classList.contains("finding"), false);
	crossWidth();
	assert.equal(
		document.getElementById("mast").parentElement,
		document.querySelector(".side-column-top"),
	);
	assert.equal(document.documentElement.classList.contains("finding"), true);
});

it("opens the phone search from its review address without a query", (context) => {
	const fixture = mountReference(context, { isNarrow: true });
	start(fixture, "search=open");
	assert.equal(
		fixture.document.getElementById("search").hasAttribute("data-window-open"),
		true,
	);
});

for (const [layer, query, readIsOpen] of [
	[
		"About",
		"dialog=about",
		({ document }) => document.getElementById("about").open,
	],
	[
		"the drawer",
		"drawer=open",
		({ document }) =>
			document.getElementById("drawer").hasAttribute("data-window-open"),
	],
	[
		"phone Search",
		"search=open",
		({ document }) =>
			document.getElementById("search").hasAttribute("data-window-open"),
	],
]) {
	it(`closes ${layer} when the address fragment changes`, (context) => {
		const fixture = mountReference(context, { isNarrow: true });
		start(fixture, query);
		assert.equal(readIsOpen(fixture), true);
		fixture.window.location.hash = "#section";
		for (const change of fixture.events.get("hashchange")) change();
		assert.equal(readIsOpen(fixture), false);
	});
}

it("clears the query a desktop visit holds when the layout turns narrow", (context) => {
	const { document, field, crossWidth } = typeQueryThenCrossWidth(context, {
		isNarrow: false,
	});
	assert.equal(document.documentElement.classList.contains("finding"), true);
	crossWidth();
	assert.equal(field.value, "");
	assert.equal(document.documentElement.classList.contains("finding"), false);
});

it("empties the focused desktop field and its results on Escape", (context) => {
	const fixture = mountReference(context);
	start(fixture);
	const { document } = fixture;
	const field = document.getElementById("find");
	field.value = "archive";
	field.emit("input");
	field.focus();
	assert.equal(document.documentElement.classList.contains("finding"), true);
	document.emit("keydown", {
		key: "Escape",
		target: field,
		preventDefault: () => undefined,
	});
	assert.equal(field.value, "");
	assert.equal(document.documentElement.classList.contains("finding"), false);
});

it("unknown review address values leave the reference as the plain visit", (context) => {
	for (const query of ["", "foo=bar", "dialog=nothing"]) {
		const fixture = mountReference(context, { isNarrow: true });
		start(fixture, query);
		const { document } = fixture;
		assert.equal(document.getElementById("about").open, false);
		assert.equal(
			document.getElementById("drawer").hasAttribute("data-window-open"),
			false,
		);
		assert.equal(
			document.getElementById("search").hasAttribute("data-window-open"),
			false,
		);
		assert.equal(document.getElementById("find").value, "");
	}
});

it("an addressed drawer opens only at the narrow width", (context) => {
	for (const [isNarrow, expected] of [
		[false, false],
		[true, true],
	]) {
		const fixture = mountReference(context, { isNarrow });
		start(fixture, "drawer=open");
		assert.equal(
			fixture.document
				.getElementById("drawer")
				.hasAttribute("data-window-open"),
			expected,
		);
	}
});

it("the open phone drawer stays open after a height-only resize", (context) => {
	const fixture = mountReference(context, { isNarrow: true });
	start(fixture, "drawer=open");
	const drawer = fixture.document.getElementById("drawer");
	assert.equal(drawer.hasAttribute("data-window-open"), true);
	fixture.window.innerHeight = 600;
	for (const resize of fixture.events.get("resize") ?? []) resize();
	assert.equal(drawer.hasAttribute("data-window-open"), true);
});

it("search matches the former name regardless of case, and the first definition", async (context) => {
	const searchIndex = buildRenderedSearchIndex({
		areas: [
			{
				id: "storage",
				name: { text: "Storage", ref: "area.name" },
				services: [
					{
						id: "current",
						name: { text: "Current service" },
						shortName: { text: "Current" },
						formerNames: [{ text: "Former Name" }],
						definitions: [
							{ claim: { text: "Stores an archive", ref: "definition" } },
						],
					},
				],
			},
		],
		uncovered: [],
		home: "cloudsoup/index.html",
		resolveAreaCycle: () => 1,
		renderServiceRow: () =>
			'<li><a class="overview-service-link" href="storage/current/index.html">Current service</a></li>',
		renderUncoveredService: () => "",
	});
	const fixture = mountReference(context, { searchIndex });
	fixture.document.getElementById("drop").dataset.home = "index.html";
	start(fixture);
	const { document } = fixture;
	const field = document.getElementById("find");
	for (const query of ["FORMER NAME", "an archive"]) {
		field.value = query;
		field.emit("input");
		await setImmediate();
		assert.equal(
			document.querySelector("#results .overview-service-link")?.textContent,
			"Current service",
		);
	}
	field.value = "unmatched";
	field.emit("input");
	await setImmediate();
	assert.equal(document.querySelector("#results .overview-service-link"), null);
	const address = fixture.window.location.href;
	for (const [query, expected] of [
		["unmatched", address],
		[
			"FORMER NAME",
			"https://example.test/cloudsoup/storage/current/index.html",
		],
	]) {
		field.value = query;
		field.emit("input");
		await setImmediate();
		let prevented = false;
		field.form.emit("submit", {
			preventDefault: () => {
				prevented = true;
			},
		});
		assert.equal(prevented, true, query);
		assert.equal(fixture.window.location.href, expected, query);
	}
});

it("the reading page leaves arrow presses to the browser", (test) => {
	const { document, window, services } = mountReference(test, {});
	installBrowserGlobals(test, { document });
	services.bindKeyboard = bindKeyboard;
	startPage(
		{
			familyBindings: familyKeyboard.keys,
			productBindings: soupKeyboard.keys,
			reviewQuery: new URLSearchParams(),
			params,
		},
		window,
		services,
	);
	for (const key of ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]) {
		let prevented = false;
		document.emit("keydown", {
			key,
			target: document.documentElement,
			preventDefault: () => {
				prevented = true;
			},
		});
		assert.equal(prevented, false, key);
	}
});

it("the review search can keep a query loading or offer its failure notice", async (context) => {
	for (const state of ["loading", "failed"]) {
		const fixture = mountReference(context, {});
		let notice;
		fixture.window.notices = {
			hasNoticeFrom: (owner) => notice?.owner === owner,
			show: (offered) => {
				notice = offered;
			},
		};
		start(fixture, `q=s3&load=${state}`);
		await setImmediate();
		const { document } = fixture;
		assert.equal(document.getElementById("find").value, "s3");
		assert.equal(
			document.querySelector(".search-loading").hidden,
			state !== "loading",
			state,
		);
		const drop = document.getElementById("drop");
		assert.equal(drop.dataset.partState, state);
		if (state === "failed") {
			assert.equal(notice.label, "search.failed");
			await notice.retry();
			assert.equal(drop.dataset.partState, "ready");
		}
	}
});
