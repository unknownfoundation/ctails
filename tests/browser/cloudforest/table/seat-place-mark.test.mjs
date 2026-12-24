// Usage:
// A seat's place mark on its portrait is drawn only when the seats' places differ.
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { sleep } from "../../shared/browser-session.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { openTable } from "./table-page.mjs";

const WIDTHS = [360, 1440];
const EQUAL_PLACES = "?state=choose";
const DIFFERENT_PLACES = "?state=right";
const SETUP_OF_FOUR = "?step=3&game=last-card&seats=4";
const START_SETTLE = 600;
const MARKS =
	"[...document.querySelectorAll('.seat .place-mark')].filter(mark=>mark.checkVisibility()).length";
const seats =
	"[...document.querySelectorAll('.seat')].filter(seat=>seat.checkVisibility()).length";

let page;
test.describe("The place mark on a seat's portrait", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	for (const width of WIDTHS) {
		test(
			"is not drawn at the start of a game, when every seat stands equal, at " +
				width,
			async () => {
				await openTable(page, EQUAL_PLACES, width);
				assert.equal(await page.js(seats), 4);
				assert.equal(await page.js(MARKS), 0);
			},
		);
		test(
			"is drawn on every seat once the places differ at " + width,
			async () => {
				await openTable(page, DIFFERENT_PLACES, width);
				assert.equal(await page.js(seats), 4);
				assert.equal(await page.js(MARKS), 4);
			},
		);
		test(
			"is not drawn on a table just started from the setup at " + width,
			async () => {
				await openTable(page, SETUP_OF_FOUR, width);
				assert.ok(await page.press("document.querySelector('#start')"));
				await sleep(START_SETTLE);
				assert.equal(
					await page.js("document.querySelector('#table').dataset.engine"),
					"last-card",
				);
				assert.equal(await page.js(seats), 4);
				assert.equal(await page.js(MARKS), 0);
			},
		);
	}
});
