import assert from "node:assert/strict";
import { it } from "node:test";
import { madePage } from "../../../../../support/cloudballoon/startup-fixture.mjs";

it("selects the summit heading and publishes the full score for a perfect review", async () => {
	const page = madePage("?state=summit");
	await page.ready;
	const world = page.select(".world");
	assert.equal(world.dataset.state, "summit");
	assert.equal(page.select("#end").getAttribute("aria-labelledby"), "summit-h");
	assert.equal(
		Number(page.select(".flag-n").textContent.match(/\d+/)[0]),
		Number(world.style.getPropertyValue("--steps")),
	);
});
