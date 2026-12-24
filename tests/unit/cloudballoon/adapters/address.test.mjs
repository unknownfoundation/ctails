import assert from "node:assert/strict";
import { it } from "node:test";
import { writeQuizDestination } from "../../../../src/cloudballoon/adapters/address.mjs";
import { supplyGlobals } from "../../../fixtures/cloudballoon/browser-values.mjs";

it("writes the supplied navigation destination", (test) => {
	const location = { href: "index.html" };
	supplyGlobals(test, { location });
	writeQuizDestination("../cloudsoup/index.html");
	assert.equal(location.href, "../cloudsoup/index.html");
});
