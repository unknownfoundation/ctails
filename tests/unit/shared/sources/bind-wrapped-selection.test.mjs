import assert from "node:assert/strict";
import { it } from "node:test";
import { bindWrappedSelection } from "../../../../src/shared/sources/bind-wrapped-selection.mjs";
import { installBrowserGlobals } from "../install-browser-globals.mjs";

it("replaces the wrapped paint after a resize and clears it when the selection collapses", (test) => {
	const bounds = [
		{ left: 18, top: 24, width: 42, height: 7 },
		{ left: 12, top: 40, width: 27, height: 7 },
		{ left: 81, top: 24, width: 0, height: 7 },
	];
	const attributes = new Map();
	const fragments = new Set();
	const link = {
		prepend: (fragment) => fragments.add(fragment),
		getBoundingClientRect: () => ({ left: 12, top: 20 }),
		setAttribute: (name, value) => attributes.set(name, value),
		removeAttribute: (name) => attributes.delete(name),
	};
	const label = { parentElement: link };
	const element = {
		nodeType: 1,
		closest: (selector) => (selector === ".source-link > span" ? label : null),
	};
	const document = Object.assign(new EventTarget(), {
		getSelection: () => selection,
		createElement: () => {
			const fragment = {
				style: {},
				setAttribute: (name, value) => {
					fragment[name] = value;
				},
				remove: () => fragments.delete(fragment),
			};
			return fragment;
		},
		createRange: () => ({
			selectNodeContents: (selected) => assert.equal(selected, label),
			getClientRects: () => [bounds[0], bounds[1]],
		}),
	});
	const selection = {
		isCollapsed: false,
		getRangeAt: () => ({
			commonAncestorContainer: element,
			getClientRects: () => bounds,
		}),
	};
	const window = new EventTarget();
	installBrowserGlobals(test, { Node: { ELEMENT_NODE: 1 } });
	bindWrappedSelection(document, window, { contains: (node) => node === link });
	document.dispatchEvent(new Event("selectionchange"));
	const initial = [...fragments];
	assert.deepEqual(
		initial.map(({ style, className }) => [style, className]),
		[
			[
				{ left: "6px", top: "4px", width: "42px", height: "7px" },
				"selection-fragment",
			],
			[
				{ left: "0px", top: "20px", width: "27px", height: "7px" },
				"selection-fragment",
			],
		],
	);
	assert.equal(attributes.has("data-painted-selection"), true);

	window.dispatchEvent(new Event("resize"));
	assert.equal(fragments.size, 2);
	assert.equal(
		initial.some((fragment) => fragments.has(fragment)),
		false,
	);
	selection.isCollapsed = true;
	document.dispatchEvent(new Event("selectionchange"));
	assert.equal(fragments.size, 0);
	assert.equal(attributes.has("data-painted-selection"), false);
});
