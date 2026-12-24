import assert from "node:assert/strict";
import { it } from "node:test";
import { compareGeometry } from "../../../../shared/design-system/compare-geometry.mjs";
import { row, styles, buildProduct } from "./fixtures/design-system-values.mjs";
it("leaves an excluded lookalike and a permitted corner override out of the comparison", () => {
	const example = buildProduct("cloudsoup", "44px");
	example.siteStyles = [
		{
			path: "product.css",
			css: ".unrelated:not(.action-button) { min-block-size:99px; } .action-button { border-radius: 0; }",
		},
	];
	assert.deepEqual(compareGeometry(styles, [row], [example]), []);
});
