import assert from "node:assert/strict";
import { it } from "node:test";
import { renderCatalogue } from "../../../../shared/ui-catalogue/render-catalogue.mjs";
import { compareGeometry } from "../../../../shared/ui-catalogue/compare-geometry.mjs";
import { row, styles, products } from "./fixtures/catalogue-values.mjs";
const buildPage = () =>
	renderCatalogue({
		products,
		rows: [row],
		differences: compareGeometry(styles, [row], products),
		fonts: "",
		conditions: [
			{
				name: "--condition-phone",
				predicate: "(max-width: 40rem)",
				file: "family/tokens.mjs",
			},
		],
	});

it("renders deterministic bytes, all axes, the difference and the unused cell", () => {
	const { html, counts } = buildPage();
	assert.equal(html, buildPage().html);
	assert.deepEqual(counts, {
		elements: 1,
		sites: 3,
		states: 1,
		widths: 3,
		modes: 3,
	});
	assert.equal((html.match(/<iframe /g) ?? []).length, 2);
	assert.match(html, /Not used on this site/);
	assert.match(html, /1 differences/);
	assert.match(html, /max-width: 40rem/);
	assert.match(html, /default-src 'none'/);
});
