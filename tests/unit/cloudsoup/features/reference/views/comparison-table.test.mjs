import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildComparisonPresentation } from "../../../../../../src/cloudsoup/features/reference/comparison-presentation.mjs";
import { buildStatementLines } from "../../../../../../src/cloudsoup/features/reference/statement-presentation.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../../../src/shared/build/html.mjs";
import { markupInputs } from "../../../../../fixtures/cloudsoup/reference-presentation.mjs";

const AT = "cloudsoup/storage/amazon-ebs/index.html";

const { renderComparisonTable: comparisonTable } = buildComparisonPresentation({
	...markupInputs,
	reportProblem: (message) => assert.fail(message),
	...buildStatementLines(markupInputs),
});

const SHORT = "per request";

const LONG = "for Regional file systems in General Purpose mode";

const text = (value, ref) => ({ text: value, ref });

const hasClass = (node, name) =>
	node.attributes?.class?.split(" ").includes(name);

const cell = (value, condition, index) => ({
	condition,
	flag: null,
	folded: false,
	minimum: Number(value),
	maximum: Number(value),
	quote: null,
	text: text(value, `made#rows[${index}].cells[0].text`),
});

const table = (rows) => ({
	columns: [
		{
			attribute: "speed",
			heading: text("Speed", "made#columns[0].heading"),
			kind: "number",
			unit: "megabyte",
			unitLabel: text("MB", "made#columns[0].unit"),
		},
	],
	rows: rows.map(([value, condition], index) => ({
		type: `kind-${index}`,
		name: text(`Kind ${index}`, `made#rows[${index}].name`),
		cells: [cell(value, condition, index)],
	})),
});

const render = (rows) => [
	...listMarkupNodes(
		parseHtml(
			comparisonTable(table(rows), {
				name: text("Speeds", "made#name"),
				headId: "made-h",
				at: AT,
			}),
		),
	),
];

const conditionsOf = (nodes) =>
	nodes.filter((node) =>
		node.attributes?.["data-field"]?.endsWith(".condition"),
	);

describe("a condition in a table", () => {
	it("stands under its value in the cell, as a quiet line named by its own field", () => {
		const nodes = render([
			["16", SHORT],
			["64", null],
		]);
		const [line] = conditionsOf(nodes);
		assert.equal(readTextContent(line), SHORT);
		assert.equal(
			line.attributes["data-field"],
			"made#rows[0].cells[0].condition",
		);
		assert.ok(hasClass(line, "condition"));
		const [first, second] = nodes.filter((node) => node.name === "td");
		assert.deepEqual(
			[...listMarkupNodes(first)].filter((node) => node === line),
			[line],
		);
		assert.deepEqual(conditionsOf([...listMarkupNodes(second)]), []);
	});

	it("stands in a table whose every column has its heading's role", () => {
		const headings = render([["16", SHORT]]).filter(
			(node) => node.attributes?.role === "columnheader",
		);
		assert.deepEqual(
			headings.map((heading) => heading.attributes.scope),
			["col", "col"],
		);
	});

	it("is never inside a column heading", () => {
		const nodes = render([
			["16", SHORT],
			["64", LONG],
		]);
		const headings = nodes.filter((node) => node.name === "th");
		assert.ok(headings.length > 0 && conditionsOf(nodes).length > 0);
		for (const heading of headings)
			assert.deepEqual(conditionsOf([...listMarkupNodes(heading)]), []);
	});

	it("keeps a long condition beneath every value that it qualifies", () => {
		const nodes = render([
			["16", LONG],
			["64", LONG],
		]);
		const values = nodes.filter((node) => hasClass(node, "cell-value"));
		assert.equal(values.length, 2);
		for (const value of values) {
			const [figure, condition] = value.children;
			assert.ok(hasClass(figure, "cell-figure"));
			assert.ok(condition && hasClass(condition, "condition"));
			assert.equal(readTextContent(condition), LONG);
		}
	});
});
