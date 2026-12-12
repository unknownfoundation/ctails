// Exercise the opening windows and outbound bar links as shipped.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const page = readFileSync(
	new URL("../../../dist/cloudforest/index.html", import.meta.url),
	"utf8",
);

describe("Forest opening windows", () => {
	it("includes a reading sheet that starts open for the site’s About text", () => {
		assert.match(
			page,
			/<dialog class="dialog-sheet dialog-sheet-reading" id="about"[^>]* open>/,
		);
	});

	it("does not repeat card counts or the pause instruction on the setup screen", () => {
		const areas = page.match(/<div class="chips area-chips"[\s\S]*?<\/div>/)[0];
		assert.doesNotMatch(areas, /class="n"|deck\.slotCount/);
		assert.doesNotMatch(page, /data-label="setup\.timerPause"/);
	});

	it("opens the three named sibling products in the same tab", () => {
		for (const product of ["cloudsoup", "cloudballoon", "cloudsunset"]) {
			assert.match(
				page,
				new RegExp(
					'href="[^"]*' + product + '/index\\.html" aria-label="[^"]+"',
				),
			);
		}
	});
});
