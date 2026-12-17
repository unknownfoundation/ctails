// Published fragments keep the browser's fragment encoding and decode only once.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { readFragmentId as fragmentId } from "../../../../src/shared/addresses/read-fragment-id.mjs";

describe("fragment IDs", () => {
	it("AS.01 decodes a valid hash once and preserves a literal plus", () => {
		for (const [hash, id] of [
			["#%71ldb", "qldb"],
			["#caf%C3%A9", "café"],
			["#%25", "%"],
			["#%2525", "%25"],
			["#a+b", "a+b"],
		])
			assert.equal(fragmentId(hash), id, hash);
	});

	it("AS.01 gives an empty or malformed hash no target", () => {
		for (const hash of ["", "#", "#%", "#%E2%82", "#%FF"])
			assert.equal(fragmentId(hash), null, hash);
	});
});
