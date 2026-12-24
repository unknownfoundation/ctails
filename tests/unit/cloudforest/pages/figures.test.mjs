// A printed answer clock shows the same reading it gives its tracked source.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderClockReading } from "../../../../src/cloudforest/pages/figures.mjs";
import { initializePageLocales } from "../../../../src/cloudforest/pages/locales.mjs";

it("links a printed clock to the supplied rule setting", () => {
	initializePageLocales();
	const html = renderClockReading(65, { setting: "clock.limit" });
	assert.ok(html.includes('data-label="timer.reading"'));
	assert.ok(html.includes("&quot;setting&quot;:&quot;clock.limit&quot;"));
	assert.ok(html.includes("1:05"));
});
