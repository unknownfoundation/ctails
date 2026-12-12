// node --test tests/table/seat-place-mark.test.mjs
// A seat's place mark on its portrait is drawn only when the seats' places differ.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sleep } from "../lib/browser.mjs";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable } from "./table-page.mjs";

const WIDTHS = [360, 1440];
const EQUAL_PLACES = "?state=choose";
const DIFFERENT_PLACES = "?state=right";
const SETUP_OF_FOUR = "?step=3&game=last-card&seats=4";
const START_SETTLE = 600;
const MARKS =
	"[...document.querySelectorAll('.seat .pl')].filter(mark=>mark.checkVisibility()).length";
const SEATS =
	"[...document.querySelectorAll('.seat')].filter(seat=>seat.checkVisibility()).length";

let page;
describe("The place mark on a seat's portrait", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const width of WIDTHS) {
		it(
			"is not drawn at the start of a game, when every seat stands equal, at " +
				width,
			async () => {
				await openTable(page, EQUAL_PLACES, width);
				assert.equal(await page.js(SEATS), 4);
				assert.equal(await page.js(MARKS), 0);
			},
		);
		it(
			"is drawn on every seat once the places differ at " + width,
			async () => {
				await openTable(page, DIFFERENT_PLACES, width);
				assert.equal(await page.js(SEATS), 4);
				assert.equal(await page.js(MARKS), 4);
			},
		);
		it(
			"is not drawn on a table just started from the setup at " + width,
			async () => {
				await openTable(page, SETUP_OF_FOUR, width);
				assert.ok(await page.press("document.querySelector('#start')"));
				await sleep(START_SETTLE);
				assert.equal(
					await page.js("document.querySelector('#table').dataset.engine"),
					"last-card",
				);
				assert.equal(await page.js(SEATS), 4);
				assert.equal(await page.js(MARKS), 0);
			},
		);
	}
});
