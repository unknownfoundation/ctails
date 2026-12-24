import assert from "node:assert/strict";
import { it } from "node:test";
import { madePage } from "../../../../../support/cloudballoon/startup-fixture.mjs";

it("keeps the normal home available after waiting for the catalogue", async () => {
	const page = madePage("");
	await page.ready;
	assert.equal(page.select(".world").dataset.state, "home");
	assert.equal(page.select(".quiz-row").disabled, false);
	assert.ok(page.select(".world").classList.contains("entering"));
});

it("a review address opens its question without parting the clouds", async () => {
	const page = madePage("?state=question");
	await page.ready;
	assert.equal(page.select(".world").dataset.state, "question");
	assert.equal(page.select(".world").classList.contains("entering"), false);
});
