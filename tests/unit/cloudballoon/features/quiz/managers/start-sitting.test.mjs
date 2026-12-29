import assert from "node:assert/strict";
import { it } from "node:test";
import { madePage } from "../../../../../fixtures/cloudballoon/startup-fixture.mjs";

it("opens the selected topic and time with a newly drawn question", async () => {
	const page = madePage("?screen=setup&area=storage&question-time=60");
	await page.ready;
	await page.start.click();
	assert.equal(page.select(".world").dataset.state, "question");
	assert.equal(page.select(".timer-figure").textContent, "1:00");
	assert.ok(page.select(".question.is-current").dataset.question);
});

it("titles the page with the quiz it started and the site", async () => {
	const page = madePage("?screen=setup&area=storage");
	await page.ready;
	await page.start.click();

	assert.equal(page.document.title, "Storage: Cloud Balloon");
});

it("draws a sitting of the length offered for the pool when Start asks for none", async () => {
	const page = madePage("?screen=setup&area=storage&quiz-length=40");
	await page.ready;
	await page.start.click();

	assert.equal(page.sittingLength, 40);
});
