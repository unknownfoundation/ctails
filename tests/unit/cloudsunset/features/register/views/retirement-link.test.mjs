import assert from "node:assert/strict";
import test from "node:test";
import { paintRetirementLink } from "../../../../../../src/cloudsunset/features/register/views/retirement-link.mjs";

test("an equal address does not write the link again", () => {
	const seen = [];
	const link = {
		getAttribute: () => "/old",
		setAttribute: (name, value) => seen.push([name, value]),
	};
	paintRetirementLink(link, "/old");
	paintRetirementLink(link, "/next");
	assert.deepEqual(seen, [["href", "/next"]]);
});
