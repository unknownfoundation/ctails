// writes the named screen without changing the existing seat count.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	paintPageScreen,
	readPageScreen,
} from "../../../../src/cloudforest/shared/page-screen.mjs";

it("writes the named screen without changing the existing seat count", () => {
	const main = { dataset: { screen: "setup", seats: "2" } };
	paintPageScreen(main, "play");
	assert.equal(readPageScreen(main), "play");
	assert.deepEqual(main.dataset, { screen: "play", seats: "2" });
});
