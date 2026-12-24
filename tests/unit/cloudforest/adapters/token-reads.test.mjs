// The token reader keeps the actual sequence of conditional CSS conversions.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../src/cloudforest/adapters/token-reads.mjs";
import { runForestModules } from "../../../support/cloudforest/module-probe.mjs";

it("uses the rendered root font size to convert a computed rem", () => {
	const scoped = runForestModules(["adapters/token-reads.mjs"], "readPixels", {
		root: {},
		getComputedStyle: () => ({
			fontSize: "20px",
			getPropertyValue: () => " 1.5rem ",
		}),
	});
	assert.equal(scoped("--card-gap"), 30);
});
