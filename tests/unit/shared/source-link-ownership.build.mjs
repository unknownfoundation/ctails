// The size of a source link and the gap between two links come from the family alone: no stylesheet of a product holds a
// rule for the link or for a list of links that sets a dimension. A product gives colour, edge and shadow through its
// tokens; where a link stands on the page (a margin, a column) is the product's own and is not a dimension of the link.
import { listSourceEntries, resolveSourceUrl } from "../../lib/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const PRODUCTS = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];
const PRODUCT_SOURCES = new URL("../../../src/", import.meta.url);
const SOURCE_LINK_OR_LIST = /\.source-links?(?![-\w])/;
const CONDITION_OF_A_SUBJECT = /:(?:has|not)\([^)]*\)/g;
const SELECTORS_IN_A_LIST = /,(?![^(]*\))/;
const DIMENSION_PROPERTY =
	/^(?:padding(?:-[\w]+)*|border(?:-[\w]+)*|box-sizing|flex-basis|gap|row-gap|column-gap|font(?:-[\w]+)*|line-height|(?:min-|max-)?(?:block|inline)-size|(?:min-|max-)?(?:width|height))$/;

// a rule is about the link where the link is what the selector ends on, or the item of a list of links; a notice that
// merely holds a list, named by `:has(.source-links)`, is the notice's rule
function isAboutSourceLink(selector) {
	const subject = selector
		.replace(CONDITION_OF_A_SUBJECT, "")
		.trim()
		.split(/\s*[\s>+~]\s*/)
		.pop();
	const glyph =
		/\bsvg(?=[:.#[\s]|$)/.test(subject) &&
		SOURCE_LINK_OR_LIST.test(selector.replace(CONDITION_OF_A_SUBJECT, ""));
	return (
		glyph ||
		SOURCE_LINK_OR_LIST.test(subject) ||
		(subject === "li" &&
			/\.source-links\s*>\s*li\s*$/.test(
				selector.replace(CONDITION_OF_A_SUBJECT, "").trim(),
			))
	);
}

function dimensionsSetForSourceLinks(css) {
	const plain = css.replace(/\/\*[\s\S]*?\*\//g, " ");
	const found = [];
	for (const [, selectors, body] of plain.matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
		if (!selectors.split(SELECTORS_IN_A_LIST).some(isAboutSourceLink)) continue;
		for (const [, property] of body.matchAll(/([\w-]+)\s*:/g)) {
			if (DIMENSION_PROPERTY.test(property))
				found.push(`${selectors.trim()} { ${property} }`);
		}
	}
	return found;
}

function stylesheetsUnder(folder) {
	return listSourceEntries(folder).flatMap((entry) => {
		const name = entry.name;
		const path = join(folder, name);
		if (entry.isDirectory()) return stylesheetsUnder(path);
		return name.endsWith(".css") ? [path] : [];
	});
}

describe("Source link ownership of padding, borders, box sizing, flex basis, gaps, type and sizes", () => {
	it("are found in a rule for the link or for an item of a list of links, and not in a rule that places the list or styles a notice that holds it", () => {
		const planted =
			".card .source-links > li { display: flex; gap: var(--heading-gap); }\n.source-link { min-block-size: 3rem; border-inline: 1px solid; color: red; }\n.panel > .source-links { margin-block-start: 1rem; }\n#about [data-notice]:has(.source-links) { gap: 1rem; }";
		assert.deepEqual(
			dimensionsSetForSourceLinks(
				".choice-explanation :is(.source-link) svg { inline-size: 3rem; }",
			),
			[".choice-explanation :is(.source-link) svg { inline-size }"],
		);
		assert.deepEqual(dimensionsSetForSourceLinks(planted), [
			".card .source-links > li { gap }",
			".source-link { min-block-size }",
			".source-link { border-inline }",
		]);
	});

	for (const product of PRODUCTS) {
		it(`are set by no stylesheet of ${product}`, () => {
			const files = ["views", "styles"].flatMap((folder) =>
				stylesheetsUnder(
					fileURLToPath(new URL(`${product}/${folder}/`, PRODUCT_SOURCES)),
				),
			);
			assert.ok(files.length > 0, `${product} has stylesheets`);
			const found = files.flatMap((file) =>
				dimensionsSetForSourceLinks(
					readFileSync(resolveSourceUrl(file), "utf8"),
				).map((rule) => `${file}: ${rule}`),
			);
			assert.deepEqual(found, []);
		});
	}
});
