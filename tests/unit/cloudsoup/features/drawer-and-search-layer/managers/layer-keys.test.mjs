import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindLayerKeys,
	onLayerTab,
} from "../../../../../../src/cloudsoup/features/drawer-and-search-layer/managers/layer-keys.mjs";

function setup({
	drawerOpen = false,
	searchOpen = false,
	query = "soup",
	notices = [],
	hasAbout = false,
} = {}) {
	const field = "field",
		hit = "result",
		clear = "clear",
		before = "skip";
	const focusWrites = [];
	const actions = [];
	let active = field;
	let closer;
	let key;
	const page = {
		find: field,
		drawer: "drawer",
		search: "search",
		readFocus: () => active,
		readQuery: () => query,
		readResultLinks: () => [hit],
		isResult: (node) => node === hit,
		readTabStops: () =>
			searchOpen
				? [field, clear, hit]
				: [before, field, clear, "services", hit],
		readLayerStops: () => [field, clear, hit],
		readNoticeStops: () => notices,
		focus: (node) => {
			active = node;
			focusWrites.push(node);
		},
	};
	bindLayerKeys({
		page,
		layers: {
			isDrawerOpen: () => drawerOpen,
			isSearchOpen: () => searchOpen,
			hideDrawer: (restore) => actions.push(["close drawer", restore]),
			hideSearch: (restore) => actions.push(["close search", restore]),
		},
		keyboard: {
			registerCloser: (callback) => {
				closer = callback;
			},
			observeFocus: (callback) => {
				key = callback;
			},
		},
		actions: {
			clearSearch: () => {
				actions.push("clear");
				query = "";
			},
			isAboutOpen: () => hasAbout,
		},
	});
	const press = (keyName = "Tab", shiftKey = false) => {
		let prevented = false;
		key({
			key: keyName,
			shiftKey,
			preventDefault: () => {
				prevented = true;
			},
		});
		return prevented;
	};
	return {
		page,
		field,
		hit,
		clear,
		before,
		actions,
		focusWrites,
		press,
		setFocus: (node) => {
			active = node;
		},
		pressEscape: () => closer(),
	};
}

it("clears a nonempty focused query on Escape when no phone layer is open", () => {
	const { actions, pressEscape } = setup();
	assert.equal(pressEscape(), true);
	assert.deepEqual(actions, ["clear"]);
	assert.equal(pressEscape(), false);
});

for (const [layer, options] of [
	["drawer", { drawerOpen: true }],
	["search", { searchOpen: true }],
]) {
	it(
		"closes the open phone " +
			layer +
			" and requests focus restoration on Escape",
		() => {
			const { actions, pressEscape } = setup(options);
			assert.equal(pressEscape(), true);
			assert.deepEqual(actions, [[`close ${layer}`, true]]);
		},
	);
}

it("moves forward from the desktop query to its first result", () => {
	const { hit, focusWrites, press } = setup();
	assert.equal(press(), true);
	assert.deepEqual(focusWrites, [hit]);
});

it("moves backward from the first desktop result to its query", () => {
	const { field, hit, focusWrites, press, setFocus } = setup();
	setFocus(hit);
	assert.equal(press("Tab", true), true);
	assert.deepEqual(focusWrites, [field]);
});

it("moves backward from Clear to the preceding desktop result", () => {
	const { hit, clear, focusWrites, press, setFocus } = setup();
	setFocus(clear);
	assert.equal(press("Tab", true), true);
	assert.deepEqual(focusWrites, [hit]);
});

it("leaves a desktop Tab at a native transition to the browser", () => {
	const { before, focusWrites, press, setFocus } = setup();
	setFocus(before);
	assert.equal(press(), false);
	assert.deepEqual(focusWrites, []);
});

it("ignores keyboard focus navigation when About owns focus", () => {
	const { focusWrites, press } = setup({ hasAbout: true });
	assert.equal(press(), false);
	assert.deepEqual(focusWrites, []);
});

it("ignores keys other than Tab while processing result order", () => {
	const { focusWrites, press } = setup();
	assert.equal(press("Enter"), false);
	assert.deepEqual(focusWrites, []);
});

it("moves phone focus from the first stop to the result without running the fallback trap", () => {
	const { hit, page, press, focusWrites } = setup({ searchOpen: true });
	page.readLayerStops = () => assert.fail("ran the trap after a handled Tab");
	assert.equal(press(), true);
	assert.deepEqual(focusWrites, [hit]);
});

it("wraps backward inside phone search to the page notice", () => {
	const { press, focusWrites } = setup({
		searchOpen: true,
		notices: ["notice"],
	});
	assert.equal(press("Tab", true), true);
	assert.deepEqual(focusWrites, ["notice"]);
});

it("wraps forward inside phone search from the page notice to the field", () => {
	const { press, setFocus, focusWrites, field } = setup({
		searchOpen: true,
		notices: ["notice"],
	});
	setFocus("notice");
	assert.equal(press(), true);
	assert.deepEqual(focusWrites, [field]);
});

it("wraps the drawer from its last available focus stop to its first", () => {
	const { page, setFocus, focusWrites, field, hit } = setup();
	setFocus(hit);
	const handled = [];
	onLayerTab(
		{ key: "Tab", preventDefault: () => handled.push(true) },
		page,
		"drawer",
	);
	assert.deepEqual(handled, [true]);
	assert.deepEqual(focusWrites, [field]);
});
