// The family source-link component sets its chip padding and gaps for every product.
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { makeTree, removeTrees, runCheck } from "./tree.mjs";

const ENTRY = "src/cloudsunset/features/register/views/entry-card.css";
const RAIL = "src/cloudsunset/features/register/views/entry-groups.css";
const OTHER_PRODUCT = "src/cloudsoup/features/reference/views/panel.css";
const SOURCE_LINKS = "src/shared/views/sources/source-links.css";

describe("Family source-link spacing", () => {
	after(removeTrees);

	for (const [title, path, css, properties] of [
		[
			"refuses a spacing variable on the entry list",
			ENTRY,
			".card .source-links { --source-link-spacing: var(--s-1); }",
			["--source-link-spacing"],
		],
		[
			"refuses an inherited spacing variable on the group rail",
			RAIL,
			".sec-lists ul { --source-link-spacing: var(--s-1); }",
			["--source-link-spacing"],
		],
		[
			"refuses chip padding and column gap in a product media query",
			OTHER_PRODUCT,
			"@media (min-width: 30rem) { .panel > a.source-link:hover { padding-inline: 0; column-gap: 0 } }",
			["column-gap", "padding-inline"],
		],
		[
			"refuses physical and logical chip padding in a selector list",
			ENTRY,
			":is(.source-link, .other), .another { padding: 0; padding-left: 0; padding-block-end: 0 }",
			["padding", "padding-block-end", "padding-left"],
		],
		[
			"refuses a gap on the family link list",
			ENTRY,
			".card .source-links { gap: 0; row-gap: 0 }",
			["gap", "row-gap"],
		],
		[
			"allows unrelated layout, link leading, longer class names and comments",
			ENTRY,
			".card:has(.source-links) { gap: 0; } .card .source-links { display: grid; --source-link-leading: 1.4; } " +
				'a:not(.source-link) { padding: 0; } .source-link-label, .source-link > svg, [title=".source-link"] { padding-inline: 0; } ' +
				"/* .source-link { padding: 0; --source-link-spacing: 0; } */",
			[],
		],
	]) {
		it(title, () => {
			const result = runCheck(
				"all",
				makeTree({
					[path]: css,
					[SOURCE_LINKS]:
						".source-link { padding-inline: var(--s-2); column-gap: var(--s-2); }",
				}),
				["--check=source-link-spacing"],
			);
			const count = properties.length;
			const refused = Number(count > 0);
			assert.equal(result.code, refused, result.lines.join("\n"));
			assert.deepEqual(
				result.lines.filter((line) =>
					line.startsWith("source-link-spacing: src/"),
				),
				properties.map(
					(property) =>
						`source-link-spacing: ${path}:1: ${property} belongs to the family source-link component`,
				),
			);
			assert.ok(
				result.lines.includes(
					`source-link-spacing: 1 stylesheets read, ${count} ${count === 1 ? "finding" : "findings"}`,
				),
			);
			assert.equal(result.last, `all: 1 checks run, ${refused} failed`);
		});
	}

	it("refuses an empty product stylesheet scan", () => {
		const result = runCheck(
			"source-link-spacing",
			makeTree({ [SOURCE_LINKS]: ".source-link { padding-inline: 0; }" }),
		);
		assert.equal(result.code, 1);
		assert.equal(
			result.last,
			"source-link-spacing: 0 stylesheets read, 1 finding",
		);
	});
});
