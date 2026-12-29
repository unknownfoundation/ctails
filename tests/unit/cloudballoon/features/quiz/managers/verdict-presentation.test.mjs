import assert from "node:assert/strict";
import { it } from "node:test";
import { madePage } from "../../../../../fixtures/cloudballoon/startup-fixture.mjs";

it("shows a timed-out verdict without a picked answer", async () => {
	const page = madePage("?screen=question&state=time-up");
	await page.ready;
	const card = page.select(".question.is-current");
	assert.equal(card.querySelector(".question-result").hidden, false);
	assert.equal(card.querySelector(".timer").hidden, true);
	assert.equal(card.querySelectorAll('.choice[aria-checked="true"]').length, 0);
	assert.ok(
		card.querySelector(".verdict-late").textContent.includes("Time is up"),
	);
});
