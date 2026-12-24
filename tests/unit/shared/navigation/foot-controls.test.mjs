import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readFootAboutTrigger,
	readPageFoot,
} from "../../../../src/shared/navigation/foot-controls.mjs";

it("keeps the footer and its About opener as separate page controls", () => {
	const foot = {};
	const opener = {};
	const elements = { "#foot": foot, ".about-open": opener, "#about": {} };
	const select = (selector) => elements[selector];
	assert.equal(readPageFoot(select), foot);
	assert.equal(readFootAboutTrigger(select), opener);
});
