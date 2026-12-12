// The Setup radios and Start share the visit's selected question duration.
import { it } from "node:test";
import assert from "node:assert/strict";
import { areas, envelope, gzip, madePage } from "./startup-fixture.mjs";
import { lengthChoices } from "./startup-page.mjs";

it("Set the quiz renders the three time radios and carries their selection into a fresh sitting", async () => {
	const short = madePage("?state=setup&area=compute&steps=19&load=loading");
	await short.ready;
	assert.equal(short.select(".setup-length").hidden, true);
	assert.equal(short.select(".len-choices:not(.time-choices)").innerHTML, "");
	assert.equal(short.select(".set-pool-length"), null);

	const exact = madePage("?state=setup&area=storage&load=loading", {
		catalogue: JSON.stringify({
			...envelope,
			areaIds: gzip({ ...areas, storage: areas.storage.slice(0, 20) }),
		}),
	});
	await exact.ready;
	assert.deepEqual(lengthChoices(exact), [
		[20, false, true],
		[40, true, false],
		[60, true, false],
	]);

	const page = madePage("?state=setup&area=compute&time=60&length=20");
	await page.ready;
	const radios = page.set.querySelectorAll('input[name="time"]');
	assert.deepEqual(
		radios.map((radio) => [
			Number(radio.value),
			radio.checked,
			radio.parentElement.querySelector("span").textContent,
		]),
		[
			[60, true, "1 min"],
			[120, false, "2 min"],
			[180, false, "3 min"],
		],
	);
	await radios[1].click();
	await page.set.querySelector('input[name="len"][value="40"]').click();
	await page.start.click();
	assert.equal(page.select(".timer-fig").textContent, "2:00");
	assert.equal(Number(page.select(".world").dataset.steps), 40);
});
