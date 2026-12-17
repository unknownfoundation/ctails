// The size of a source link and the gap between two links come from the family alone: no stylesheet of a product holds a
// rule for the link or for a list of links that sets a dimension. A product gives colour, edge and shadow through its
// tokens; where a link stands on the page (a margin, a column) is the product's own and is not a dimension of the link.
import assert from "node:assert/strict";
import { join } from "node:path";
import { describe, it } from "node:test";
import { buildSourceFileReader } from "../../../../src/shared/build/source-files.mjs";
import { listPublicProducts } from "../../../../src/shared/build/places.mjs";

const SOURCE_LINK_OR_LIST = /\.source-links?(?![-\w])/;
const CONDITION_OF_A_SUBJECT = /:(?:has|not)\([^)]*\)/g;
const SELECTORS_IN_A_LIST = /,(?![^(]*\))/;
const DIMENSION_PROPERTY =
	/^(?:padding(?:-[\w]+)*|border(?:-[\w]+)*|box-sizing|flex-basis|gap|row-gap|column-gap|font(?:-[\w]+)*|line-height|(?:min-|max-)?(?:block|inline)-size|(?:min-|max-)?(?:width|height))$/;

// a rule is about the link where the link is what the selector ends on, or the item of a list of links; a notice that
// merely holds a list, named by `:has(.source-links)`, is the notice's rule
const isAboutSourceLink = (selector) => {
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
};

const dimensionsSetForSourceLinks = (css) => {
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
};

describe("Source link ownership of padding, borders, box sizing, flex basis, gaps, type and sizes", () => {
	for (const product of listPublicProducts()) {
		it(`are set by no stylesheet of ${product}`, () => {
			const sources = buildSourceFileReader();
			const files = sources
				.listRoleFiles(join("src", product))
				.filter((file) => file.endsWith(".css"));
			assert.ok(files.length > 0, `${product} has stylesheets`);
			const found = files.flatMap((file) => {
				const stylesheet = sources.read(file, "utf8");
				return dimensionsSetForSourceLinks(stylesheet).map(
					(rule) => `${file}: ${rule}`,
				);
			});
			assert.deepEqual(found, []);
		});
	}
});
