// Publishing the same revision requires an independent version change.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isVersionRaised } from "../../../../release/version-raised/check-version-change.mjs";

describe("The release version", () => {
	for (const [current, previous, raised] of [
		["1.0.0", "0.9.0", true],
		["1.0.0", "1.0.0", false],
		["1.2.9", "1.2.10", false],
		["1.2.10", "1.2.9", true],
		["1.2.0-next.10", "1.2.0-next.9", true],
		["1.2.0-next.9", "1.2.0", false],
		["1.2.0", "1.2.0-next.9", true],
		["1.2.0+manifest", "1.2.0+build", false],
		["1.2.0-next.alpha", "1.2.0-next.9", true],
		["1.2.0-next.9", "1.2.0-next.alpha", false],
		["1.0.0-a.1", "1.0.0-a", true],
		["1.0.0-a", "1.0.0-a.1", false],
		["1.0", "0.9.0", false],
		["01.0.0", "0.9.0", false],
		["1.0.0", "0.09.0", false],
		["1.0.0", undefined, false],
	]) {
		it(`treats ${current} after ${previous} as ${raised ? "raised" : "not raised"}`, () => {
			assert.equal(
				isVersionRaised(current, JSON.stringify({ version: previous })),
				raised,
			);
		});
	}
	it("accepts the first release after a revision without package.json", () => {
		assert.equal(isVersionRaised("1.0.0", null), true);
	});
	it("refuses an unreadable previous manifest", () => {
		assert.throws(() => isVersionRaised("1.0.0", "{"), SyntaxError);
	});
});
