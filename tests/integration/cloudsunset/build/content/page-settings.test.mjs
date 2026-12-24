import assert from "node:assert/strict";
import test from "node:test";
import {
	entryIconFiles,
	siteConfig,
} from "../../../../../src/cloudsunset/build/content/page-settings.mjs";

test("the site reads separate exact settings for the product and its icon files", () => {
	assert.equal(Object.hasOwn(siteConfig, "productId"), false);
	assert.equal(
		Object.values(entryIconFiles).every((file) => file.endsWith(".svg")),
		true,
	);
});
