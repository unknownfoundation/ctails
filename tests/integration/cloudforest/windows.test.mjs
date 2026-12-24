// Exercise the opening windows and outbound bar links as shipped.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const DIALOG_CLASS_SHEET_READING_PATTERN =
	/<dialog class="dialog-sheet dialog-sheet-reading" id="about"[^>]* open>/;

const DIV_CLASS_CHIPS_AREA_PATTERN =
	/<div class="chips area-chips"[\s\S]*?<\/div>/;

const CLASS_DECK_SLOT_COUNT_PATTERN = /class="n"|deck\.slotCount/;

const DATA_LABEL_SETUP_TIMER_PAUSE_PATTERN = /data-label="setup\.timerPause"/;

const page = readFileSync(
	new URL("../../../dist/cloudforest/index.html", import.meta.url),
	"utf8",
);

describe("Forest opening windows", () => {
	it("includes a reading sheet that starts open for the site’s About text", () => {
		assert.match(page, DIALOG_CLASS_SHEET_READING_PATTERN);
	});

	it("does not repeat card counts or the pause instruction on the setup screen", () => {
		const areas = page.match(DIV_CLASS_CHIPS_AREA_PATTERN)[0];
		assert.doesNotMatch(areas, CLASS_DECK_SLOT_COUNT_PATTERN);
		assert.doesNotMatch(page, DATA_LABEL_SETUP_TIMER_PAUSE_PATTERN);
	});

	it("opens the three named sibling products in the same tab", () => {
		for (const product of ["cloudsoup", "cloudballoon", "cloudsunset"]) {
			assert.match(
				page,
				new RegExp(`href="[^"]*${product}/index\\.html" aria-label="[^"]+"`),
			);
		}
	});
});
