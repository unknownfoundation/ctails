import assert from "node:assert/strict";
import { it } from "node:test";
import { setImmediate } from "node:timers/promises";
import { startPage } from "../../../src/cloudsoup/app.mjs";
import { mountReference } from "../../fixtures/cloudsoup/mount-reference.mjs";

const params = { drawer: "drawer", dialog: "dialog", search: "search", q: "q" };
function start({ window, services }, query = "") {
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
}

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

it("binds scrollbar room and the family bar at startup", (context) => {
	const fixture = mountReference(context);
	let observers = 0;
	fixture.window.MutationObserver = class {
		constructor() {
			observers++;
		}
		observe = () => undefined;
	};
	start(fixture);
	assert.equal(observers, 2);
});

it("binds keyboard and notices after obtaining the page", (context) => {
	const fixture = mountReference(context);
	const calls = [];
	fixture.services.bindKeyboard = (...maps) => calls.push(maps);
	fixture.services.bindPageNotices = () => calls.push("notices");
	start(fixture);
	assert.deepEqual(calls, [[[], []], "notices"]);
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

function typeQueryThenCrossWidth(context, { isNarrow }) {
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
}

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
