import assert from "node:assert/strict";
import { it } from "node:test";
import { renderStaticSelectors } from "../../../../shared/design-system/read-styles.mjs";
it("makes interactive selector states static while preserving declaration strings", () => {
	assert.equal(
		renderStaticSelectors(
			'.action-button:hover:not(:focus-visible) { content: ":hover"; }',
		),
		'.action-button.specimen-hover:not(.specimen-focus) { content: ":hover"; }',
	);
});
