import assert from "node:assert/strict";
import { it } from "node:test";
import { ROOT } from "../../../../../src/shared/build/source-files.mjs";
import { buildDesignSystem } from "../../../../shared/design-system/build-design-system.mjs";
import { buildProduct, row, styles } from "./fixtures/design-system-values.mjs";

const buildFixture = (familyStyles = styles) =>
	buildDesignSystem(ROOT, {
		readStyles: async () => ({
			products: [buildProduct("cloudsoup", "44px")],
			familyStyles,
			conditions: [],
			fonts: "",
		}),
		buildRows: () => [row],
		buildOwnRows: () => [],
	});

it("renders the same bytes from identical generator inputs", async () => {
	const first = await buildFixture();
	assert.deepEqual(first.findings, []);
	assert.equal(first.counts.elements, 1);
	assert.deepEqual(first.files, (await buildFixture()).files);
});

it("refuses generation while a family stylesheet has no specimen", async () => {
	const result = await buildFixture({
		...styles,
		"controls/chip.css": ".chip { display: flex; }",
	});
	assert.deepEqual(result.findings, [
		"controls/chip.css: family stylesheet has no design system row",
	]);
	assert.deepEqual(result.files, {});
});
