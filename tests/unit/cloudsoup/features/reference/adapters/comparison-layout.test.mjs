import assert from "node:assert/strict";
import { it } from "node:test";
import { comparisonElement } from "../../../../../fixtures/cloudsoup/comparison-element.mjs";
import { buildComparisonControls } from "../../../../../../src/cloudsoup/features/reference/adapters/comparison-layout.mjs";

it("reads each comparison column from its own heading and cells", () => {
	const table = { tHead: { rows: [{ cells: ["Measure", "Rate"] }] } };
	const parts = {
		layout: { onViewportResize: () => undefined },
		listReferenceElements: (_selector, element) => {
			assert.equal(element, table);
			return [{ cells: ["A", "1"] }, { cells: ["B", "2"] }];
		},
	};
	assert.deepEqual(buildComparisonControls(parts).readColumns(table), [
		{ head: "Measure", cells: ["A", "B"] },
		{ head: "Rate", cells: ["1", "2"] },
	]);
});

it("reads the attached probe's geometry and its computed line height", () => {
	const probe = {
		getBoundingClientRect: () => ({ width: 51 }),
		scrollHeight: 34,
	};
	const cell = {
		textContent: "Speed",
		appendChild: (node) => assert.equal(node, probe),
	};
	const document = {
		createElement: (tag) => {
			assert.equal(tag, "span");
			return probe;
		},
	};
	const layout = buildComparisonControls({
		layout: { onViewportResize: () => undefined },
		readComputedStyle: () => ({ lineHeight: "17px" }),
		pageDocument: document,
	});
	const measurements = layout.buildTextProbe(cell);
	assert.deepEqual(
		[
			measurements.readWidth(),
			measurements.readHeight(),
			measurements.readLineHeight(),
		],
		[51, 34, 17],
	);
});

const pageDocument = { createElement: comparisonElement };

const probeControls = buildComparisonControls({
	pageDocument,
	layout: { onViewportResize: () => undefined },
});

it("attaches the probe within its cell to inherit the cell's type metrics", () => {
	const parent = comparisonElement("td");
	parent.textContent = "  Speed ";
	probeControls.buildTextProbe(parent);
	assert.equal(parent.children.length, 1);
	const [node] = parent.children;
	assert.equal(node.textContent, "Speed");
	assert.equal(node.className, "comparison-probe");
});

it("changes the probe from minimum sizing to the decided width", () => {
	const parent = comparisonElement("td");
	const probe = probeControls.buildTextProbe(parent);
	const [node] = parent.children;
	probe.minimize();
	assert.equal(node.classes.has("probe-minimum"), true);
	probe.paintWidth(30);
	assert.equal(node.properties.get("--column-width"), "30px");
	assert.equal(node.classes.has("probe-minimum"), false);
});
