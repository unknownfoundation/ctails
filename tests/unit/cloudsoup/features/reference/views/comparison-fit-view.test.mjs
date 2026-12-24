import assert from "node:assert/strict";
import { it } from "node:test";
import {
	buildComparisonFitView,
	buildComparisonProbe,
} from "../../../../../../src/cloudsoup/features/reference/views/comparison-fit-view.mjs";

function element(tag) {
	const children = [];
	const classes = new Set();
	const properties = new Map();
	const attributes = new Map();
	return {
		tag,
		textContent: "",
		children,
		classes,
		properties,
		attributes,
		appendChild: (node) => children.push(node),
		prepend: (node) => children.unshift(node),
		classList: {
			add: (name) => classes.add(name),
			remove: (name) => classes.delete(name),
		},
		style: {
			setProperty: (name, value) => properties.set(name, value),
			removeProperty: (name) => properties.delete(name),
		},
		toggleAttribute(name, on) {
			if (on) attributes.set(name, "");
			else attributes.delete(name);
		},
		removeAttribute: (name) => attributes.delete(name),
	};
}
const pageDocument = { createElement: element };

it("passes allocated column and table widths to the stylesheet", () => {
	const table = element("table");
	const view = buildComparisonFitView({
		pageDocument,
		findElement: () => null,
	});
	view.paintWidths(table, [25, 30], 55);
	assert.equal(table.classes.has("is-fitted"), true);
	assert.equal(table.properties.get("--table-width"), "55px");
	assert.deepEqual(
		table.children[0].children.map((node) =>
			node.properties.get("--column-width"),
		),
		["25px", "30px"],
	);
});

it("clears fitted sizing when the table returns to native layout", () => {
	const table = element("table");
	const old = { remove: () => table.children.shift() };
	const view = buildComparisonFitView({ pageDocument, findElement: () => old });
	view.paintWidths(table, [25, 30], 55);
	view.paintDefaultWidths(table);
	assert.deepEqual(table.children, []);
	assert.equal(table.classes.has("is-fitted"), false);
	assert.equal(table.properties.has("--table-width"), false);
});

it("adds and removes a horizontal comparison keyboard stop with overflow", () => {
	const frame = element("div");
	const view = buildComparisonFitView({
		pageDocument,
		findElement: () => null,
	});
	view.paintOverflow(frame, true);
	assert.equal(frame.attributes.has("data-overflows"), true);
	assert.equal(frame.tabIndex, 0);
	frame.attributes.set("tabindex", "0");
	view.paintOverflow(frame, false);
	assert.equal(frame.attributes.has("data-overflows"), false);
	assert.equal(frame.attributes.has("tabindex"), false);
});

it("attaches the probe within its cell to inherit the cell's type metrics", () => {
	const parent = element("th");
	parent.textContent = "  Speed ";
	const probe = buildComparisonProbe(pageDocument, parent);
	assert.deepEqual(parent.children, [probe.node]);
	assert.equal(probe.node.textContent, "Speed");
	assert.equal(probe.node.className, "comparison-probe");
});

it("changes the probe from minimum sizing to the decided width", () => {
	const probe = buildComparisonProbe(pageDocument, element("th"));
	probe.minimize();
	assert.equal(probe.node.classes.has("probe-minimum"), true);
	probe.paintWidth(30);
	assert.equal(probe.node.properties.get("--column-width"), "30px");
	assert.equal(probe.node.classes.has("probe-minimum"), false);
});
