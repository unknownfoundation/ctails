// The token reader keeps the actual sequence of conditional CSS conversions.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../src/cloudforest/adapters/board-page.mjs";
import { readPixels } from "../../../../src/cloudforest/adapters/token-reads.mjs";

it("uses the rendered root font size to convert a computed rem", (test) => {
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "getComputedStyle"));
	globalThis.document = { documentElement: {}, getElementById: () => ({}) };
	startBoardPage({ params: {} });
	globalThis.getComputedStyle = () => ({
		fontSize: "20px",
		getPropertyValue: () => " 1.5rem ",
	});
	const scoped = readPixels;
	assert.equal(scoped("--card-gap"), 30);
});
