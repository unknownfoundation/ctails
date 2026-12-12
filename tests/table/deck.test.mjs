// node --test tests/table/deck.test.mjs
// The deck on the table is a picture of the stock, not a control: a press on it shows nothing and changes nothing.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { sleep } from "../lib/browser.mjs";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable } from "./table-page.mjs";

const DESKTOP_WIDTH = 1440;
const PHONE_WIDTH = 360;
const FLIGHT_WAIT = 150;
const LAST_CARD_TABLE = "?state=choose";
const HANDS =
	"[...document.querySelectorAll('.seat')].map(seat=>[...seat.querySelectorAll('.hand > li')].map(li=>li.dataset.card))";
const LADDER_SETUP = "?step=3&game=ladder&seats=2&areas=storage";
const FLIGHT_TRIES = 100;
const FLIGHT_STEP = 30;
const FLIGHT_CENTRES =
	"[...document.querySelectorAll('.dealing-card')].map(flight=>{const box=flight.getBoundingClientRect();return [box.left+box.width/2,box.top+box.height/2];})";
const FLIGHTS = "document.querySelectorAll('.dealing-card').length";

let page;
describe("The deck on the table", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const [width, query] of [
		[DESKTOP_WIDTH, LAST_CARD_TABLE],
		[PHONE_WIDTH, LAST_CARD_TABLE],
	]) {
		it(
			"starts no flight of dealing cards and leaves every hand as it was when pressed at " +
				width +
				" " +
				query,
			async () => {
				await openTable(page, query, width);
				const before = await page.js(HANDS);
				assert.ok(before.flat().length > 0, "hands to compare");
				assert.equal(
					await page.js("document.querySelector('.deck').checkVisibility()"),
					true,
					"the deck is on the table",
				);
				assert.ok(
					await page.press("document.querySelector('.deck .stack')"),
					"the deck is pressed",
				);
				assert.equal(
					await page.js(FLIGHTS),
					0,
					"no dealing card right after the press",
				);
				await sleep(FLIGHT_WAIT);
				assert.equal(
					await page.js(FLIGHTS),
					0,
					"no dealing card a moment after the press",
				);
				assert.deepEqual(await page.js(HANDS), before);
			},
		);
	}
	for (const width of [DESKTOP_WIDTH, PHONE_WIDTH]) {
		it(
			"stands in Ladder's middle, and the opening deal's first cards fly from inside it at " +
				width,
			async () => {
				await openTable(page, LADDER_SETUP, width);
				assert.ok(
					await page.press("document.querySelector('#start')"),
					"the game is started",
				);
				let flights = [];
				for (let tries = 0; tries < FLIGHT_TRIES && !flights.length; tries++) {
					await sleep(FLIGHT_STEP);
					flights = await page.js(FLIGHT_CENTRES);
				}
				assert.ok(flights.length > 0, "the opening deal flies");
				const deck = await page.js(
					"document.querySelector('.deck .stack').getBoundingClientRect().toJSON()",
				);
				assert.ok(deck.width > 0, "the deck is drawn in Ladder");
				// the cards fly one after another: those not yet launched still wait at their start, the first may already have left it
				assert.ok(
					flights.some(
						([x, y]) =>
							x >= deck.left &&
							x <= deck.right &&
							y >= deck.top &&
							y <= deck.bottom,
					),
					"no flight starts inside the deck " + JSON.stringify([deck, flights]),
				);
			},
		);
	}
	it("gives the deck no pointer cursor", async () => {
		await openTable(page, LAST_CARD_TABLE, DESKTOP_WIDTH);
		assert.notEqual(
			await page.js(
				"getComputedStyle(document.querySelector('.deck .stack')).cursor",
			),
			"pointer",
		);
	});
});
