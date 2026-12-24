import assert from "node:assert/strict";
import { it } from "node:test";
import { showFromAddress } from "../../../../../../src/cloudsoup/features/reference/managers/start-from-address.mjs";

const scenario = ({
	hasLayer = false,
	isOpening = true,
	isReturning = false,
} = {}) => {
	const target = {};
	const calls = [];
	let onLoad;
	let onChange;
	const layout = {
		isReturning,
		readHash: () => "#section",
		readViewFragment: () => target,
		onLoad: (callback) => {
			onLoad = callback;
		},
		onResponsiveChange: (callback) => {
			onChange = callback;
		},
		scrollTo: (element, options) => calls.push(["scroll", element, options]),
	};
	const start = () =>
		showFromAddress({
			layout,
			view: {
				paintControlsVisible: () => calls.push("controls"),
			},
			presentation: {
				showAddressedView: (element) => calls.push(["view", element]),
				headers: {
					bindHeaderSizes: () => calls.push("observe sizes"),
					measureTabs: () => calls.push("measure tabs"),
				},
				opening: {
					bindOpeningLayout: () => calls.push("track layout"),
					isOpeningPage: () => isOpening,
					showCurrentArea: (fresh) => calls.push(["list", fresh]),
				},
				applyCurrentPanel: () => calls.push("panel"),
			},
			openingActions: {
				isLayerOpen: () => hasLayer,
				onInitialLayout: () => calls.push("initial layout"),
				onResponsiveChange: () => calls.push("changed layout"),
				onAddress: () => calls.push("address"),
			},
		});
	return {
		start,
		calls,
		target,
		load: () => onLoad(),
		change: () => onChange(),
	};
};

it("shows controls before measuring their size and applying address intents", () => {
	const { start, calls, target } = scenario();
	start();
	assert.deepEqual(calls, [
		"controls",
		"observe sizes",
		"track layout",
		["view", target],
		"initial layout",
		["list", true],
		"address",
	]);
});

it("relays a breakpoint change to the responsive intent", () => {
	const { start, calls, change } = scenario();
	start();
	calls.length = 0;
	change();
	assert.deepEqual(calls, ["changed layout"]);
});

it("repositions the addressed section on load while the page is opening", () => {
	const { start, calls, target, load } = scenario();
	start();
	calls.length = 0;
	load();
	assert.deepEqual(calls, [
		["list", true],
		"measure tabs",
		["scroll", target, { block: "start" }],
		"panel",
	]);
});

for (const [condition, options] of [
	["while a layer is open", { hasLayer: true }],
	["after the reader moves", { isOpening: false }],
	["while the browser restores the page", { isReturning: true }],
]) {
	it(`does not scroll the page on load ${condition}`, () => {
		const { start, calls, load } = scenario(options);
		start();
		calls.length = 0;
		load();
		assert.ok(!calls.some((entry) => entry[0] === "scroll"));
	});
}
