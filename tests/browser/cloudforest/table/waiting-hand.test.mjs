// Usage:
// A waiting hand is a fan that reads as waiting, not as disabled: muted a little, its cards' colours legible.
import assert from "node:assert/strict";
import { test } from "../../shared/register-case.mjs";
import { openTablePreview } from "./table-preview.mjs";
import { openTable } from "./table-page.mjs";

const WIDTHS = [360, 1440];
const LAST_CARD_TABLE = "?state=choose";
// a waiting hand keeps at least this share of its cards' light, so the suit colours and the caption's words stay legible
const WAITING_LIGHT_AT_LEAST = 0.7;
const FULL = 1;
// run in the page: the light and the opacity of each waiting seat's hand, the hand of the seat in turn left out
const WAITING_HANDS = `(() => [...document.querySelectorAll('.seat:not([aria-current]) .hand')].filter(hand => hand.checkVisibility()).map(hand => {
  const style = getComputedStyle(hand);
  const light = style.filter.match(/brightness\\(([\\d.]+)\\)/);
  return {light:light ? Number(light[1]) : 1,opacity:Number(style.opacity),cards:hand.children.length};
}))()`;

let page;
test.describe("The waiting hands", () => {
	openTablePreview((preview) => {
		page = preview;
	});
	for (const width of WIDTHS) {
		test(
			"keep most of their light and all of their opacity, so they read as waiting and not as disabled, at " +
				width,
			async () => {
				await openTable(page, LAST_CARD_TABLE, width);
				if (width < 768)
					await page.press(
						"document.querySelector('.seat:not(.is-turn) .hand-toggle')",
					);
				const hands = await page.js(WAITING_HANDS);
				assert.ok(hands.length >= 1, "waiting hands to compare");
				for (const hand of hands) {
					assert.ok(
						hand.light >= WAITING_LIGHT_AT_LEAST,
						"a waiting hand keeps " + hand.light + " of its light",
					);
					assert.equal(hand.opacity, FULL);
				}
			},
		);
	}
});
