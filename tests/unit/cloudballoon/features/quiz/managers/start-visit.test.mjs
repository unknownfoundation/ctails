import assert from "node:assert/strict";
import { it } from "node:test";
import { madePage } from "../../../../../fixtures/cloudballoon/startup-fixture.mjs";
import { lengthChoices } from "../../../../../support/cloudballoon/startup-page.mjs";

it("keeps the normal home available after waiting for the catalogue", async () => {
	const page = madePage("");
	await page.ready;
	assert.equal(page.select(".world").dataset.state, "home");
	assert.equal(page.select(".quiz-row").disabled, false);
	assert.ok(page.select(".world").classList.contains("entering"));
});

it("a review address opens its question without parting the clouds", async () => {
	const page = madePage("?screen=question");
	await page.ready;
	assert.equal(page.select(".world").dataset.state, "question");
	assert.equal(page.select(".world").classList.contains("entering"), false);
});

const checkedTime = (page) =>
	page.set.querySelectorAll('input[name="time"]').find((radio) => radio.checked)
		?.value;

it("a setup address opens Setup with the length and the minutes it names, when the pool and the rules offer them", async () => {
	const named = madePage(
		"?screen=setup&area=storage&quiz-length=40&question-time=60",
	);
	await named.ready;
	assert.equal(named.select(".world").dataset.state, "home");
	assert.equal(named.set.open, true);
	assert.deepEqual(lengthChoices(named), [
		[20, false, false],
		[40, false, true],
		[60, true, false],
	]);
	assert.equal(checkedTime(named), "60");

	const unoffered = madePage("?screen=setup&area=storage&question-time=90");
	await unoffered.ready;
	assert.equal(checkedTime(unoffered), "120", "a time the rules do not offer");
});

it("a setup address with a small step count opens Setup for a pool too small for any length", async () => {
	const page = madePage("?screen=setup&area=storage&questions-available=7");
	await page.ready;

	assert.equal(page.set.open, true);
	assert.equal(page.set.querySelector("fieldset.setup-length").hidden, true);
});

it("an About address opens About over the home", async () => {
	const page = madePage("?screen=home&dialog=about");
	await page.ready;

	assert.equal(page.select("#dialog-about").open, true);
	assert.equal(page.select(".world").dataset.state, "home");
});
