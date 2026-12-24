import assert from "node:assert/strict";
import { it } from "node:test";
import { comparisonElement } from "../../../../../fixtures/cloudsoup/comparison-element.mjs";
import { buildComparisonFitView } from "../../../../../../src/cloudsoup/features/reference/views/comparison-fit-view.mjs";

const pageDocument = { createElement: comparisonElement };

it("passes allocated column and table widths to the stylesheet", () => {
	const table = comparisonElement("table");
	const view = buildComparisonFitView({
		pageDocument,
		readReferenceElement: () => null,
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
	const table = comparisonElement("table");
	const old = { remove: () => table.children.shift() };
	const view = buildComparisonFitView({
		pageDocument,
		readReferenceElement: () => old,
	});
	view.paintWidths(table, [25, 30], 55);
	view.paintDefaultWidths(table);
	assert.deepEqual(table.children, []);
	assert.equal(table.classes.has("is-fitted"), false);
	assert.equal(table.properties.has("--table-width"), false);
});

it("adds and removes a horizontal comparison keyboard stop with overflow", () => {
	const frame = comparisonElement("div");
	const view = buildComparisonFitView({
		pageDocument,
		readReferenceElement: () => null,
	});
	view.paintOverflow(frame, true);
	assert.equal(frame.attributes.has("data-overflows"), true);
	assert.equal(frame.tabIndex, 0);
	frame.attributes.set("tabindex", "0");
	view.paintOverflow(frame, false);
	assert.equal(frame.attributes.has("data-overflows"), false);
	assert.equal(frame.attributes.has("tabindex"), false);
});
