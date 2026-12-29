// Balloon app start driven through the page in scenarios.

import assert from "node:assert/strict";
import { it } from "node:test";
import { madePage } from "../../fixtures/cloudballoon/startup-fixture.mjs";

it("offers the same radio markup for length and time", async () => {
	const page = madePage("?screen=setup&area=storage");
	await page.ready;
	const rendered = page.set.querySelectorAll(".length-choice");
	assert.deepEqual(
		rendered.map((label) => label.firstElementChild.getAttribute("name")),
		["len", "len", "len", "time", "time", "time"],
	);
	for (const label of rendered) {
		assert.ok(label.classList.contains("action-button"));
		assert.ok(label.classList.contains("quiet-button"));
		assert.equal(label.firstElementChild.getAttribute("type"), "radio");
	}
});
