import assert from "node:assert/strict";
import { it } from "node:test";
import { madePage } from "../../../../../fixtures/cloudballoon/startup-fixture.mjs";

const DIGITS_PATTERN = /\d+/;

it("selects the summit heading and publishes the full score for a perfect review", async () => {
	const page = madePage("?screen=report&earlier-answers=all-right");
	await page.ready;
	const world = page.select(".world");
	assert.equal(world.dataset.state, "summit");
	assert.equal(
		page.select("#end").getAttribute("aria-labelledby"),
		"summit-heading",
	);
	assert.equal(
		Number(page.select(".flag-number").textContent.match(DIGITS_PATTERN)[0]),
		Number(world.style.getPropertyValue("--steps")),
	);
});
