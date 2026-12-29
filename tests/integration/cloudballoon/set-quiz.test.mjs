// The setup selection supplies the time and length of a new sitting.
import { it } from "node:test";
import assert from "node:assert/strict";
import {
	areas,
	envelope,
	gzip,
	madePage,
} from "../../fixtures/cloudballoon/startup-fixture.mjs";
import { lengthChoices } from "../../support/cloudballoon/startup-page.mjs";

const SHORT_LENGTH = 20;

const MEDIUM_LENGTH = 40;

const LONG_LENGTH = 60;

const ONE_MINUTE = 60;

const TWO_MINUTES = 120;

const THREE_MINUTES = 180;

it("Setup hides length choices when the area's pool falls below the shortest offer", async () => {
	const short = madePage(
		"?screen=setup&area=compute&questions-available=19&loading=waiting",
	);
	await short.ready;
	assert.equal(short.select(".setup-length").hidden, true);
	assert.equal(
		short.select(".length-choices:not(.time-choices)").innerHTML,
		"",
	);
	assert.equal(short.select(".set-pool-length"), null);
});

it("Setup offers only the shortest length when the area's pool exactly fits it", async () => {
	const exact = madePage("?screen=setup&area=storage&loading=waiting", {
		catalogue: JSON.stringify({
			...envelope,
			areaIds: gzip({
				...areas,
				storage: areas.storage.slice(0, SHORT_LENGTH),
			}),
		}),
	});
	await exact.ready;
	assert.deepEqual(lengthChoices(exact), [
		[SHORT_LENGTH, false, true],
		[MEDIUM_LENGTH, true, false],
		[LONG_LENGTH, true, false],
	]);
});

it("Setup carries the selected duration and length into a fresh sitting", async () => {
	const page = madePage(
		"?screen=setup&area=compute&question-time=60&quiz-length=20",
	);
	await page.ready;
	const radios = page.set.querySelectorAll('input[name="time"]');
	assert.deepEqual(
		radios.map((radio) => [
			Number(radio.value),
			radio.checked,
			radio.parentElement.querySelector("span").textContent,
		]),
		[
			[ONE_MINUTE, true, "1 min"],
			[TWO_MINUTES, false, "2 min"],
			[THREE_MINUTES, false, "3 min"],
		],
	);
	await radios[1].click();
	await page.set.querySelector('input[name="len"][value="40"]').click();
	await page.start.click();
	assert.equal(page.select(".timer-figure").textContent, "2:00");
	assert.equal(
		Number(page.select(".world").style.getPropertyValue("--steps")),
		MEDIUM_LENGTH,
	);
});
