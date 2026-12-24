import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPages } from "../../../../src/cloudsoup/build/render-pages.mjs";

const MISSING_SERVICE_ICON_ARCH_PATTERN = /missing service icon Arch_/;

it("refuses a missing service icon before reading the publication stamp", () => {
	const absent = new URL("./absent-soup-icon-folder/", import.meta.url)
		.pathname;
	assert.throws(
		() =>
			renderPages({
				settings: {},
				argumentsList: [],
				readStamp: () => assert.fail("stamp read before validation"),
				pageAssets: {
					awsIcons: absent,
				},
			}),
		new RegExp(MISSING_SERVICE_ICON_ARCH_PATTERN),
	);
});
