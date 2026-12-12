// Run with the built review page followed by each slice's Markdown case sheet.
// The sheets travel with the hand-back package, outside the published site.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { parse, textOf, walk } from "../../scripts/check/html.mjs";

const [page, ...sheets] = process.argv.slice(2);
it("lists every case from the supplied slices exactly once", () => {
	assert.ok(
		page && sheets.length,
		"pass review-cases.html and the slice sheets",
	);
	const expected = sheets.flatMap((sheet) => {
		const rows = [
			...readFileSync(sheet, "utf8").matchAll(/^\|\s*(S\d+\.\d+)\s*\|/gm),
		];
		assert.ok(rows.length, sheet + " has no case rows");
		return rows.map((match) => match[1]);
	});
	assert.equal(
		new Set(expected).size,
		expected.length,
		"case IDs repeat in the sheets",
	);
	const headings = [...walk(parse(readFileSync(page, "utf8")))].filter(
		(node) => node.name === "h3" && node.parent.name === "article",
	);
	const shown = headings.map((heading) => {
		const link = heading.children.find((child) => child.name === "a");
		assert.ok(
			link?.attributes.href,
			"each case heading links to its review address",
		);
		return textOf(link).trim().split(/\s+/)[0];
	});
	assert.deepEqual(shown.sort(), expected.sort());
});
