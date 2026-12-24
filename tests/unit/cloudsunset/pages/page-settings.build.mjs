import assert from "node:assert/strict";
import test from "node:test";
import {
	ENTRY_ICON_FILES,
	SITE_CONFIG,
} from "../../../../src/cloudsunset/pages/page-settings.mjs";

test("the site reads separate exact settings for the product and its icon files", () => {
	assert.equal(SITE_CONFIG.productId, "cloudsunset");
	assert.equal(
		Object.values(ENTRY_ICON_FILES).every((file) => file.endsWith(".svg")),
		true,
	);
});
