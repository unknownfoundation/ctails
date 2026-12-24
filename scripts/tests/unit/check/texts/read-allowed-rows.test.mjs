import assert from "node:assert/strict";
import { it } from "node:test";
import { readAllowedRows } from "../../../../check/texts/read-allowed-rows.mjs";
import {
	inspectTextMarkings as inspect,
	soupRow,
	buildTreeWithRecords,
} from "../../../../shared/testing/fixtures/text-marking-values.mjs";

const UNKNOWN_SITE_ROW_PATTERN = /row 1.*unknown site cloudsop/;

const ROW_2_DUPLICATE_ALLOWED_SEPARATOR_PATTERN =
	/row 2.*duplicate allowed separator/;

it("reads the allowed separators in the tree it checks: a row the tree keeps passes its text", () => {
	const pageText = `<html><body><h1 data-label="a.b">Title</h1><i>§</i></body></html>`;
	const own = inspect(
		buildTreeWithRecords(pageText, undefined, {
			"scripts/check/texts/settings.mjs": [
				{ ...soupRow, element: "i", text: "§" },
			],
		}),
		{ args: ["cloudsoup", "--dry"] },
	);

	assert.equal(own.code, 0, own.lines.join("\n"));

	const real = inspect(buildTreeWithRecords(pageText), {
		args: ["cloudsoup", "--dry"],
	});

	assert.ok(
		real.lines.some((line) =>
			line.includes('the text "§" lies in no element marked'),
		),
	);
});

it("refuses unknown sites and repeated separator locations before filtering scope", () => {
	for (const [rows, diagnostic] of [
		[[{ ...soupRow, site: "cloudsop" }], new RegExp(UNKNOWN_SITE_ROW_PATTERN)],
		[
			[soupRow, { ...soupRow, why: "Another reason" }],
			new RegExp(ROW_2_DUPLICATE_ALLOWED_SEPARATOR_PATTERN),
		],
	]) {
		const root = buildTreeWithRecords(
			'<p data-label="a.b">Title</p>',
			undefined,
			{
				"scripts/check/texts/settings.mjs": rows,
			},
		);
		const result = inspect(root, { args: ["cloudsoup"] });
		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.match(result.lines.join("\n"), diagnostic);
	}
});

const file = "scripts/check/texts/settings.mjs";

const read = (value) =>
	readAllowedRows(
		{ file, value },
		{
			discoveredProducts: ["cloudsoup"],
			resolveRelativePath: (path) => path,
		},
	);

it("reports a non-list and names every invalid authored row", () => {
	assert.deepEqual(read({}), {
		findings: [`${file}: expected a list of allowed separators`],
		reads: [[0, "allowed rows"]],
	});
	const result = read([
		{ ...soupRow, why: "" },
		{ ...soupRow, files: [] },
		{ ...soupRow, element: "i.first.second" },
		{ ...soupRow, between: "date" },
	]);
	assert.deepEqual(result, {
		findings: [1, 2, 3, 4].map(
			(row) =>
				file +
				": row " +
				row +
				" needs a site, files, element, text and reason; between may name time",
		),
		reads: [[4, "allowed rows"]],
	});
});

it("expands a separator for two delivered paths without dropping the element or condition", () => {
	assert.deepEqual(
		read([
			{
				site: "cloudsoup",
				files: ["cloudsoup/index.html", "cloudsoup/part.js"],
				element: "i.space",
				text: "·",
				why: "separates time values",
				between: "time",
			},
		]),
		{
			rows: [
				{
					site: "cloudsoup",
					file: "dist/cloudsoup/index.html",
					element: "i.space",
					text: "·",
					why: "separates time values",
					between: "time",
				},
				{
					site: "cloudsoup",
					file: "dist/cloudsoup/part.js",
					element: "i.space",
					text: "·",
					why: "separates time values",
					between: "time",
				},
			],
		},
	);
});
