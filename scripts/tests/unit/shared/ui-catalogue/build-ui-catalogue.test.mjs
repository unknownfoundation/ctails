import assert from "node:assert/strict";
import { it } from "node:test";
import { ROOT } from "../../../../../src/shared/build/source-files.mjs";
import { buildUiCatalogue } from "../../../../shared/ui-catalogue/build-ui-catalogue.mjs";
import { row, styles, buildProduct } from "./fixtures/catalogue-values.mjs";

const buildFixture = (familyStyles = styles) =>
	buildUiCatalogue(ROOT, {
		readStyles: async () => ({
			products: [buildProduct("cloudsoup", "44px")],
			familyStyles,
			conditions: [],
			fonts: "",
		}),
		buildRows: () => [row],
	});

it("renders the same bytes from identical generator inputs", async () => {
	const first = await buildFixture();
	assert.deepEqual(first.findings, []);
	assert.equal(first.counts.elements, 1);
	assert.equal(first.html, (await buildFixture()).html);
});

it("refuses generation while a family stylesheet has no specimen", async () => {
	const result = await buildFixture({
		...styles,
		"controls/chip.css": ".chip { display: flex; }",
	});
	assert.deepEqual(result.findings, [
		"controls/chip.css: family stylesheet has no catalogue row",
	]);
	assert.equal(result.html, undefined);
});
