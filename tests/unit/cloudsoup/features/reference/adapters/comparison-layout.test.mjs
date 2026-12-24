import assert from "node:assert/strict";
import { it } from "node:test";
import { buildComparisonControls } from "../../../../../../src/cloudsoup/features/reference/adapters/comparison-layout.mjs";

it("reads each comparison column from its own heading and cells", () => {
	const table = { tHead: { rows: [{ cells: ["Measure", "Rate"] }] } };
	const parts = {
		selectElements: (_selector, element) => {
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
	const cell = {};
	const document = {};
	const probe = {
		node: { getBoundingClientRect: () => ({ width: 51 }), scrollHeight: 34 },
	};
	const layout = buildComparisonControls(
		{
			readComputedStyle: () => ({ lineHeight: "17px" }),
			pageDocument: document,
		},
		(pageDocument, element) => {
			assert.equal(pageDocument, document);
			assert.equal(element, cell);
			return probe;
		},
	);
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
