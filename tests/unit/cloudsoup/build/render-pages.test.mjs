import assert from "node:assert/strict";
import { it } from "node:test";
import { renderPages } from "../../../../src/cloudsoup/build/render-pages.mjs";

it("refuses a missing service icon before reading the publication stamp", () => {
	const absent = new URL("./absent-soup-icon-folder/", import.meta.url)
		.pathname;
	assert.throws(
		() =>
			renderPages({}, [], () => assert.fail("stamp read before validation"), {
				awsIcons: absent,
			}),
		/missing service icon Arch_/,
	);
});
