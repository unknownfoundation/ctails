import assert from "node:assert/strict";
import { it } from "node:test";
import { renderStaticSelectors } from "../../../../shared/ui-catalogue/read-styles.mjs";
it("makes interactive selector states static while preserving declaration strings", () => {
	assert.equal(
		renderStaticSelectors(
			'.action-button:hover:not(:focus-visible) { content: ":hover"; }',
		),
		'.action-button.catalogue-hover:not(.catalogue-focus) { content: ":hover"; }',
	);
});
