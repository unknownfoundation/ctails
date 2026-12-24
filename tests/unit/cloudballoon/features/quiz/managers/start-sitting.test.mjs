import assert from "node:assert/strict";
import { it } from "node:test";
import { madePage } from "../../../../../support/cloudballoon/startup-fixture.mjs";

it("opens the selected topic and time with a newly drawn question", async () => {
	const page = madePage("?state=setup&area=storage&time=60");
	await page.ready;
	await page.start.click();
	assert.equal(page.select(".world").dataset.state, "question");
	assert.equal(page.select(".timer-figure").textContent, "1:00");
	assert.ok(page.select(".question.is-current").dataset.question);
});
