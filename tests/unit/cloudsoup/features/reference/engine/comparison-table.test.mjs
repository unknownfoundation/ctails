import assert from "node:assert/strict";
import { it } from "node:test";
import { buildComparisonTable } from "../../../../../../src/cloudsoup/features/reference/engine/comparison-table.mjs";

it("distinguishes figures, flags and empty cells on scoped row addresses", () => {
	const table = {
		columns: [
			{ attribute: "size", unit: "byte", kind: "number" },
			{ attribute: "flag", kind: "flag" },
			{ attribute: "missing", kind: "text" },
		],
		rows: [{ type: "known", cells: [{ maximum: 17 }, { flag: false }, null] }],
	};
	const failures = [];
	const result = buildComparisonTable(table, {
		rowPrefix: "scoped/",
		reportProblem: (failure) => failures.push(failure),
	});
	assert.deepEqual(
		result.rows[0].cells.map(({ cellForm, pointer }) => [cellForm, pointer]),
		[
			["numeric", "scoped/known:size"],
			["yes-no", "scoped/known:flag"],
			["nil", "scoped/known:missing"],
		],
	);
	assert.deepEqual(failures, []);
});

it("requires a measured kind, unit and finite maximum before a column aligns as a figure", () => {
	const row = {
		type: "known",
		cells: [
			{ maximum: 17 },
			{ maximum: 17 },
			{ maximum: null },
			{ flag: null },
		],
	};
	const columns = [
		{ attribute: "unitless", kind: "number" },
		{ attribute: "text", kind: "text", unit: "byte" },
		{ attribute: "missing-limit", kind: "range", unit: "byte" },
		{ attribute: "missing-flag", kind: "flag" },
	];
	const result = buildComparisonTable(
		{ columns, rows: [row] },
		{ rowPrefix: "" },
	);
	assert.deepEqual(result.figureColumnsByIndex, [false, false, false, false]);
	assert.deepEqual(
		result.rows[0].cells.map(({ cellForm }) => cellForm),
		["txt", "txt", "txt", "txt"],
	);
	assert.equal(result.columnCount, 5);
});

it("reports an unmatched kind and the corresponding unowned table row", () => {
	const problems = [];
	const items = [{ id: "present" }, { id: "absent" }];
	const table = {
		columns: [],
		rows: [
			{ type: "present", cells: [] },
			{ type: "unexpected", cells: [] },
		],
	};
	buildComparisonTable(table, {
		rowPrefix: "",
		items,
		reportProblem: (problem) => problems.push(problem),
	});
	assert.deepEqual(problems, [
		"the kind absent has no row in its table",
		"no type unexpected",
	]);
});

it("names the row and both counts when a row has a surplus cell, and draws no cell without a column", () => {
	const problems = [];
	const table = {
		columns: [{ attribute: "size", unit: "byte", kind: "number" }],
		rows: [{ type: "wide", cells: [{ maximum: 1 }, { maximum: 2 }] }],
	};
	const result = buildComparisonTable(table, {
		rowPrefix: "",
		reportProblem: (problem) => problems.push(problem),
	});
	assert.deepEqual(problems, ["the row wide has 2 cells for 1 columns"]);
	assert.equal(result.rows[0].cells.length, 1);
});

it("names the row and both counts when a row misses a cell", () => {
	const problems = [];
	const table = {
		columns: [
			{ attribute: "size", unit: "byte", kind: "number" },
			{ attribute: "note", kind: "text" },
		],
		rows: [{ type: "short", cells: [{ maximum: 1 }] }],
	};
	buildComparisonTable(table, {
		rowPrefix: "",
		reportProblem: (problem) => problems.push(problem),
	});
	assert.deepEqual(problems, ["the row short has 1 cells for 2 columns"]);
});
