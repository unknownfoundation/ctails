import assert from "node:assert/strict";
import { it } from "node:test";
import { createLayerState } from "../../../../../../src/cloudsoup/features/phone-layers/managers/layer-state.mjs";

function setup({ narrow = true, currentLink = null } = {}) {
	const drawer = {};
	const search = {};
	const side = {};
	const opener = {};
	const main = {};
	const effects = [];
	const frames = [];
	let press;
	const page = {
		behind: [drawer, search, side, opener, main],
		drawer,
		search,
		side,
		servicesButton: opener,
		isNarrow: () => narrow,
		readTopHeight: () => 48,
		scrollDrawer: () => effects.push("reset drawer scroll"),
		readDrawerLink: () => currentLink,
		focusDrawerLink: (link) => effects.push(["focus drawer link", link]),
		focusDrawerOpener: () => effects.push("focus services"),
		focusSearchOpener: () => effects.push("focus search opener"),
		focusField: () => effects.push("focus query"),
		nextFrame: (callback) => frames.push(callback),
		onDrawerPress: (callback) => {
			press = callback;
		},
	};
	const view = {
		showTopbar: () => effects.push("show topbar"),
		openDrawer: (model) => effects.push(["open drawer", model]),
		closeDrawer: (inert) => effects.push(["close drawer", inert]),
		openSearch: (inert) => effects.push(["open search", inert]),
		closeSearch: (inert) => effects.push(["close search", inert]),
		setSideInert: (inert) => effects.push(["side inert", inert]),
		finishInstantDrawer: () => effects.push("enable drawer motion"),
	};
	const placement = {
		placeResultsInSearch() {},
		placeResultsInMain() {},
		placePhoneMastheadAndSearch() {},
		placeDesktopMastheadAndSearch() {},
	};
	return {
		...createLayerState(page, view, placement, () =>
			effects.push("dismiss search"),
		),
		drawer,
		search,
		side,
		opener,
		main,
		effects,
		frames,
		press: () => press(),
		widen: () => {
			narrow = false;
		},
	};
}

it("makes the phone bar visible when its feature binds", () => {
	assert.deepEqual(setup().effects, ["show topbar"]);
});

it("makes only the background inert when the drawer opens", () => {
	const layers = setup();
	layers.openDrawer(false);
	assert.equal(layers.isLayerOpen(), true);
	assert.equal(layers.isSearchOpen(), false);
	assert.deepEqual(layers.effects[1], [
		"open drawer",
		{
			isInstant: false,
			height: 48,
			inert: [layers.search, layers.main],
		},
	]);
});

it("switches the open layer from drawer to search", () => {
	const layers = setup();
	layers.openDrawer(false);
	layers.effects.length = 0;
	layers.openSearch();
	assert.equal(layers.isDrawerOpen(), false);
	assert.equal(layers.isSearchOpen(), true);
	assert.equal(layers.isLayerOpen(), true);
	assert.deepEqual(layers.effects, [
		["close drawer", true],
		["open search", [layers.drawer, layers.side, layers.opener, layers.main]],
		"focus query",
	]);
});

it("dismisses search before returning focus to its opener", () => {
	const layers = setup();
	layers.openSearch();
	layers.effects.length = 0;
	layers.closeSearch(true);
	assert.equal(layers.isLayerOpen(), false);
	assert.deepEqual(layers.effects, [
		["close search", true],
		"dismiss search",
		"focus search opener",
	]);
});

it("closes the drawer when the layout crosses to desktop", () => {
	const layers = setup();
	layers.openDrawer(false);
	layers.widen();
	layers.updateResponsiveLayout();
	assert.equal(layers.isDrawerOpen(), false);
	assert.deepEqual(layers.effects.slice(-2), [
		["close drawer", false],
		["side inert", false],
	]);
});

it("releases the side column on desktop even with no open layer", () => {
	const layers = setup();
	layers.updateResponsiveLayout();
	layers.widen();
	layers.updateResponsiveLayout();
	assert.deepEqual(layers.effects.slice(1), [
		["side inert", true],
		["side inert", false],
	]);
});

it("focuses the desktop search field without opening a layer", () => {
	const layers = setup({ narrow: false });
	layers.openDrawer(false);
	layers.openSearch();
	assert.equal(layers.isLayerOpen(), false);
	assert.deepEqual(layers.effects.slice(1), ["focus query"]);
});

it("focuses the current link after returning the drawer to its top", () => {
	const link = {};
	const layers = setup({ currentLink: link });
	layers.press();
	assert.deepEqual(layers.effects.slice(-2), [
		"reset drawer scroll",
		["focus drawer link", link],
	]);
});

it("restores normal drawer motion after two animation frames", () => {
	const { openDrawer, frames, effects } = setup();
	openDrawer(true);
	assert.equal(effects[1][1].isInstant, true);
	assert.equal(frames.length, 1);
	frames.shift()();
	assert.equal(frames.length, 1);
	assert.ok(!effects.includes("enable drawer motion"));
	frames.shift()();
	assert.equal(effects.at(-1), "enable drawer motion");
});

it("leaves an already open drawer unchanged", () => {
	const layers = setup();
	layers.openDrawer(false);
	layers.effects.length = 0;
	layers.openDrawer(false);
	assert.deepEqual(layers.effects, []);
});

it("returns focus to Services when its open drawer is closed by the same button", () => {
	const layers = setup();
	layers.press();
	layers.press();
	assert.equal(layers.isDrawerOpen(), false);
	assert.equal(layers.effects.at(-1), "focus services");
});

it("dismisses phone search before opening the drawer", () => {
	const layers = setup();
	layers.openSearch();
	layers.openDrawer(false);
	assert.equal(layers.isSearchOpen(), false);
	assert.equal(layers.isDrawerOpen(), true);
	assert.deepEqual(layers.effects.slice(3, 5), [
		["close search", true],
		"dismiss search",
	]);
});

it("dismisses phone search on desktop while keeping the field focused", () => {
	const layers = setup();
	layers.openSearch();
	layers.effects.length = 0;
	layers.widen();
	layers.updateResponsiveLayout();
	assert.equal(layers.isSearchOpen(), false);
	assert.deepEqual(layers.effects, [
		["close search", false],
		"dismiss search",
		["side inert", false],
	]);
});

it("keeps open-layer state inside one binding", () => {
	const first = setup();
	const next = setup();
	first.openSearch();
	assert.equal(first.isSearchOpen(), true);
	assert.equal(next.isSearchOpen(), false);
});
