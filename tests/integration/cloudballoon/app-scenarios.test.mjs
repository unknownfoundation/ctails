// Balloon app start driven through the page in scenarios.
import { it } from "node:test";
import assert from "node:assert/strict";
import {
	bundle,
	envelope,
	gzip,
	madePage,
} from "../../fixtures/cloudballoon/startup-fixture.mjs";

const FUNCTION_SHOW_SETUP_OPTIONS_PATTERN =
	/function showSetupOptions\([^)]*\) \{([\s\S]*?)\n {2}\}/;

it("offers the same radio markup for length and time and reads the pool once per Setup draw", async () => {
	const page = madePage("?state=setup&area=storage");
	await page.ready;
	const rendered = page.set.querySelectorAll(".length-choice");
	assert.deepEqual(
		rendered.map((label) => label.firstElementChild.getAttribute("name")),
		["len", "len", "len", "time", "time", "time"],
	);
	assert.equal(
		bundle.match(/class="length-choice action-button quiet-button"/g)?.length,
		1,
	);
	const draw = bundle.match(FUNCTION_SHOW_SETUP_OPTIONS_PATTERN)?.[1];
	assert.ok(draw);
	assert.equal(
		(draw.match(/(?:poolSizeFor|offerFor)\(/g) ?? []).length,
		0,
		"the draw receives capacity and the offer from Setup",
	);
});

for (const [name, catalogue] of [
	["malformed outer JSON", "{"],
	[
		"an unreadable area map",
		JSON.stringify({ ...envelope, areaIds: gzip(null) }),
	],
	[
		"an area missing from the rows’ membership",
		JSON.stringify({ ...envelope, areaIds: gzip({ compute: ["first"] }) }),
	],
]) {
	it(`offers Retry and names the catalogue failure for ${name}`, async () => {
		const page = madePage("", { catalogue });
		await page.ready;
		assert.equal(page.set.open, true);
		assert.equal(page.start.disabled, true);
		assert.equal(typeof page.notice()?.retry, "function");
		assert.equal(page.notice().words, "The questions didn’t load.");
		assert.deepEqual(page.requests, []);
	});
}
