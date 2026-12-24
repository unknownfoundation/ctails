// A fact's condition stands under its value, in a table's cell or on a figure's tile.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { cardById as byId } from "../../../src/cloudsoup/pages/read-reference.mjs";
import { renderComparisonTable as comparisonTable } from "../../../src/cloudsoup/features/reference/views/comparison-table.mjs";
import { renderServiceCard as service } from "../../../src/cloudsoup/features/reference/views/service-card.mjs";
import { areaById } from "../../../src/cloudsoup/pages/read-reference.mjs";
import {
	parse,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";

const AT = "cloudsoup/storage/amazon-ebs/index.html";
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
		type: "kind-" + index,
		name: text("Kind " + index, `made#rows[${index}].name`),
		cells: [cell(value, condition, index)],
	})),
});
const render = (rows) => [
	...listMarkupNodes(
		parse(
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
		assert.ok(hasClass(line, "cond"));
		const [first, second] = nodes.filter((node) => node.name === "td");
		assert.deepEqual(
			[...listMarkupNodes(first)].filter((node) => node === line),
			[line],
		);
		assert.deepEqual(conditionsOf([...listMarkupNodes(second)]), []);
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
			assert.ok(hasClass(figure, "n"));
			assert.ok(condition && hasClass(condition, "cond"));
			assert.equal(readTextContent(condition), LONG);
		}
	});
});

describe("a condition on a figure", () => {
	const figure = (condition) => ({
		condition,
		facts: ["made/kind:fact"],
		folded: false,
		label: text("Input size", "made#facts[0].label"),
		level: 2,
		of: [],
		quotes: [],
		unitLabel: null,
		value: text("5 GB", "made#facts[0].text"),
	});
	const tiles = (numbers) =>
		[
			...listMarkupNodes(
				parse(
					service(
						{ ...byId.get("amazon-ebs"), numbers },
						areaById.get("storage"),
						AT,
					),
				),
			),
		].filter((node) => hasClass(node, "fig-tile"));

	it("stands under the figure’s value as the same quiet line, named by its own field", () => {
		const [tile] = tiles([figure("per request")]);
		const [line] = conditionsOf([...listMarkupNodes(tile)]);
		assert.equal(readTextContent(line), "per request");
		assert.equal(line.attributes["data-field"], "made#facts[0].condition");
		assert.ok(hasClass(line, "cond"));
	});

	it("draws no line for a figure with no condition", () => {
		const [tile] = tiles([figure(null)]);
		assert.deepEqual(conditionsOf([...listMarkupNodes(tile)]), []);
	});
});
