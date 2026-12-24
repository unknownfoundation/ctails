import assert from "node:assert/strict";
import { it } from "node:test";
import { bindWrappedSelection } from "../../../../src/shared/sources/bind-wrapped-selection.mjs";
import { installBrowserGlobals } from "../../../support/shared/install-browser-globals.mjs";

const FIRST_LINE = { left: 18, top: 24, width: 42, height: 7 };

const SECOND_LINE = { left: 12, top: 40, width: 27, height: 7 };

const EMPTY_FRAGMENT = { left: 81, top: 24, width: 0, height: 7 };

const bindSelectionFixture = (test, lines, bounds) => {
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
	const selectedLabels = [];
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
			selectNodeContents: (selected) => selectedLabels.push(selected),
			getClientRects: () => lines,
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
	return {
		attributes,
		document,
		fragments,
		label,
		selectedLabels,
		selection,
		window,
	};
};

it("replaces the wrapped paint after a resize and clears it when the selection collapses", (test) => {
	const {
		attributes,
		document,
		fragments,
		label,
		selectedLabels,
		selection,
		window,
	} = bindSelectionFixture(
		test,
		[FIRST_LINE, SECOND_LINE],
		[FIRST_LINE, SECOND_LINE, EMPTY_FRAGMENT],
	);
	document.dispatchEvent(new Event("selectionchange"));
	const initial = [...fragments];
	assert.deepEqual(selectedLabels, [label]);
	assert.deepEqual(
		initial.map(({ style, className, "aria-hidden": hidden }) => [
			style,
			className,
			hidden,
		]),
		[
			[
				{ left: "6px", top: "4px", width: "42px", height: "7px" },
				"selection-fragment",
				"true",
			],
			[
				{ left: "0px", top: "20px", width: "27px", height: "7px" },
				"selection-fragment",
				"true",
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

it("leaves a one-line label to native selection", (test) => {
	const { attributes, document, fragments, label, selectedLabels } =
		bindSelectionFixture(test, [FIRST_LINE], [FIRST_LINE]);

	document.dispatchEvent(new Event("selectionchange"));

	assert.deepEqual(selectedLabels, [label]);
	assert.equal(fragments.size, 0);
	assert.equal(attributes.has("data-painted-selection"), false);
});
