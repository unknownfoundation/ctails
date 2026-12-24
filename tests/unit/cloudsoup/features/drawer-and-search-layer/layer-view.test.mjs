import assert from "node:assert/strict";
import { it } from "node:test";
import { buildDrawerAndSearchLayerView } from "../../../../../src/cloudsoup/features/drawer-and-search-layer/layer-view.mjs";
import { mountReference } from "../../../../fixtures/cloudsoup/mount-reference.mjs";

it("leaves the drawer's controls available and releases the rest of the page on close", (context) => {
	const { document, page } = mountReference(context);
	const get = (id) => document.getElementById(id);
	const root = document.documentElement;
	const side = get("side"),
		drawer = get("drawer"),
		servicesButton = get("services"),
		main = get("main");
	const heights = [];
	root.style.setProperty = (...write) => heights.push(write);
	const view = buildDrawerAndSearchLayerView({
		behind: [side, main, servicesButton],
		drawer,
		root,
		drawerSide: page.drawerSide,
		servicesButton,
		searchLayer: page.searchLayer,
		topBar: get("topBar"),
		openSearchButton: get("search-open"),
	});
	view.paintDrawerOpen({ height: 36, inert: [main], isInstant: true });
	assert.equal(main.inert, true);
	assert.equal(servicesButton.inert, false);
	assert.deepEqual(drawer.attributes, {
		id: "drawer",
		role: "dialog",
		"aria-modal": "true",
		"data-window-open": "",
		"aria-labelledby": "services",
	});
	assert.deepEqual(heights, [["--top-height", "36px"]]);
	assert.equal(side.classList.contains("open"), true);
	assert.equal(root.classList.contains("drawer-open"), true);
	assert.equal(root.classList.contains("has-open-layer"), true);
	assert.equal(servicesButton.getAttribute("aria-expanded"), "true");
	assert.equal(root.classList.contains("still"), true);
	view.paintDrawerTransition();
	assert.equal(root.classList.contains("still"), false);
	view.paintDrawerClosed(true);
	assert.equal(main.inert, false);
	assert.equal(side.inert, true);
	assert.deepEqual(drawer.attributes, { id: "drawer" });
	assert.equal(side.classList.contains("open"), false);
	assert.equal(root.classList.contains("drawer-open"), false);
	assert.equal(root.classList.contains("has-open-layer"), false);
	assert.equal(servicesButton.getAttribute("aria-expanded"), "false");
});

it("exposes only the search layer and restores the supplied side state on close", (context) => {
	const { document, page } = mountReference(context);
	const get = (id) => document.getElementById(id);
	const root = document.documentElement;
	const side = get("side"),
		search = get("search"),
		main = get("main");
	const button = get("search-open");
	const view = buildDrawerAndSearchLayerView({
		behind: [side, main, search],
		drawer: get("drawer"),
		root,
		drawerSide: page.drawerSide,
		searchLayer: page.searchLayer,
		servicesButton: get("services"),
		topBar: get("topBar"),
		openSearchButton: button,
	});
	view.paintSideInert(true);
	assert.equal(side.inert, true);
	view.paintSearchOpen([side, main]);
	assert.equal(search.inert, false);
	assert.equal(main.inert, true);
	assert.equal(search.hasAttribute("data-window-open"), true);
	assert.equal(search.classList.contains("open"), true);
	assert.equal(root.classList.contains("has-open-layer"), true);
	assert.equal(button.getAttribute("aria-expanded"), "true");
	view.paintSearchClosed(false);
	assert.equal(main.inert, false);
	assert.equal(side.inert, false);
	assert.equal(search.hasAttribute("data-window-open"), false);
	assert.equal(search.classList.contains("open"), false);
	assert.equal(root.classList.contains("has-open-layer"), false);
	assert.equal(button.getAttribute("aria-expanded"), "false");
});
