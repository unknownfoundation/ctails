// node --test tests/table/turn-plate.test.mjs
// One mark says whose turn it is: the gold outline of the plate of the seat that acts. It replaces the coloured ring round the
// portrait, costs the plate no space, and the plates of the seats that wait carry no outline and are not dimmed so far that they read as
// disabled.
import assert from "node:assert/strict";
import { after, before, describe, it } from "node:test";
import { openPage } from "../../scripts/look/page.mjs";
import { openTable } from "./table-page.mjs";

const WIDTHS = [360, 1440];
const GAMES = [
	["Last card", "?state=choose"],
	[
		"Last card, a played card answered by the next seat",
		"?state=played&seats=2",
	],

	["Ladder", "?game=ladder&state=choose"],
	["Collect", "?game=collect&state=ready"],
];
const LAST_CARD_TABLE = "?state=choose";
const ROUNDING = 0.5;
// a waiting seat's portrait is muted, never dimmed to under this share, so it does not read as disabled
const WAITING_PORTRAIT_OPACITY_AT_LEAST = 0.6;
const GOLD = `(() => {
  const sample = document.createElement('i');
  sample.style.color = 'var(--gold)';
  document.querySelector('#table').append(sample);
  const colour = getComputedStyle(sample).color;
  sample.remove();
  return colour;
})()`;
const PLATES = (gold) => `(${readPlates})(${JSON.stringify(gold)})`;
const PASS_THE_TURN = `(() => {
  const seats = [...document.querySelectorAll('.seat')].filter(seat => seat.checkVisibility());
  const acting = seats.findIndex(seat => seat.getAttribute('aria-current') === 'true');
  seats[acting].removeAttribute('aria-current');
  seats[(acting+1)%seats.length].setAttribute('aria-current','true');
})()`;
const WINDOW_PORTRAIT_SHADOWS =
	"[...document.querySelectorAll('.question-portraits .portrait')].map(portrait => getComputedStyle(portrait).boxShadow)";

// run in the page: each visible seat's plate, with whether it is outlined in the colour inside its box, and its portrait's ring and dimming
function readPlates(gold) {
	return [...document.querySelectorAll(".seat")]
		.filter((seat) => seat.checkVisibility())
		.map((seat) => {
			const plate = seat.querySelector(".plate");
			const box = plate.getBoundingClientRect();
			const style = getComputedStyle(plate);
			return {
				seat: seat.dataset.p,
				acting: seat.getAttribute("aria-current") === "true",
				outlined:
					style.outlineColor === gold &&
					style.outlineStyle === "solid" &&
					parseFloat(style.outlineWidth) > 0,
				box: { x: box.x, y: box.y, width: box.width, height: box.height },
				portraitShadows: [...seat.querySelectorAll(".portrait")].map(
					(portrait) => getComputedStyle(portrait).boxShadow,
				),
				portraitOpacity: Number(
					getComputedStyle(seat.querySelector(".portraits")).opacity,
				),
			};
		});
}

let page;
describe("The plate of the seat in turn", () => {
	before(async () => {
		page = await openPage(process.env.FOREST_BROWSER_PORT);
	});
	after(async () => {
		await page?.close();
	});
	for (const [name, query] of GAMES)
		for (const width of WIDTHS) {
			it(
				"is the one plate outlined in gold, and it is the seat that acts, in " +
					name +
					" at " +
					width,
				async () => {
					await openTable(page, query, width);
					const plates = await page.js(PLATES(await page.js(GOLD)));
					assert.ok(plates.length >= 2, "plates to compare");
					assert.deepEqual(
						plates.filter((plate) => plate.outlined).map((plate) => plate.seat),
						plates.filter((plate) => plate.acting).map((plate) => plate.seat),
					);
					assert.equal(
						plates.filter((plate) => plate.outlined).length,
						1,
						"the plates outlined: " +
							JSON.stringify(
								plates.map((plate) => [plate.seat, plate.outlined]),
							),
					);
				},
			);
			it(
				"leaves no ring round any portrait, and the waiting seats' portraits stay legible, in " +
					name +
					" at " +
					width,
				async () => {
					await openTable(page, query, width);
					const plates = await page.js(PLATES(await page.js(GOLD)));
					assert.ok(plates.length >= 2, "plates to compare");
					for (const plate of plates)
						assert.deepEqual(
							plate.portraitShadows.filter((shadow) => shadow !== "none"),
							[],
							"seat " + plate.seat + " has a ring",
						);
					for (const plate of plates.filter((row) => !row.acting)) {
						assert.equal(plate.outlined, false, "a waiting plate is outlined");
						assert.ok(
							plate.portraitOpacity >= WAITING_PORTRAIT_OPACITY_AT_LEAST,
							"a waiting portrait is dimmed to " + plate.portraitOpacity,
						);
					}
					assert.deepEqual(
						(await page.js(WINDOW_PORTRAIT_SHADOWS)).filter(
							(shadow) => shadow !== "none",
						),
						[],
						"the question window's portrait has a ring",
					);
				},
			);
		}
	for (const width of WIDTHS) {
		it(
			"keeps every plate's box where it was when the turn passes to the next seat at " +
				width,
			async () => {
				await openTable(page, LAST_CARD_TABLE, width);
				const gold = await page.js(GOLD);
				const before = await page.js(PLATES(gold));
				await page.js(PASS_THE_TURN);
				const after = await page.js(PLATES(gold));
				assert.ok(before.length >= 2, "plates to compare");
				assert.notDeepEqual(
					after.map((plate) => plate.outlined),
					before.map((plate) => plate.outlined),
					"the outline did not move with the turn",
				);
				for (const [index, plate] of before.entries())
					for (const side of ["x", "y", "width", "height"]) {
						assert.ok(
							Math.abs(plate.box[side] - after[index].box[side]) <= ROUNDING,
							"seat " +
								plate.seat +
								" " +
								side +
								" moved from " +
								plate.box[side] +
								" to " +
								after[index].box[side] +
								" at " +
								width,
						);
					}
			},
		);
	}
});
